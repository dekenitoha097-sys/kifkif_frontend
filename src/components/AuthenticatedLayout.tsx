import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { deleteNativeDeviceToken, saveNativeDeviceToken, startNativePush } from '../lib/native-push';
import BottomNavigation from './BottomNavigation';
import GroupActionSheet, { type GroupAction, type GroupSummary } from './GroupActionSheet';
import NewExpenseSheet from './NewExpenseSheet';
import ProfileSheet, { type ProfileGroup } from './ProfileSheet';
import type { AuthUser } from '../types';

type GroupOption = ProfileGroup & { inviteCode: string };
type MeResponse = {
  user: { id: string; displayName: string; phone: string; paymentMeans: string[] };
  groups: GroupOption[];
};

export default function AuthenticatedLayout({ user: initialUser, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(initialUser);
  const [addAction, setAddAction] = useState<(() => void) | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeGroup, setActiveGroup] = useState<GroupOption | null>(null);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [expenseGroup, setExpenseGroup] = useState<{ id: string; userId: string; initialExpense?: { id: string; title: string; category: string; amountCents: number; shares: { id: string; weight: number }[] } } | null>(null);
  const [groupAction, setGroupAction] = useState<GroupAction | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [homeReload, setHomeReload] = useState(0);
  const [toast, setToast] = useState('');
  const nativeToken = useRef<string | null>(null);
  const stopNativePush = useRef<(() => Promise<void>) | null>(null);
  const closeExpenseSheet = useCallback(() => setExpenseGroup(null), []);
  const closeGroupAction = useCallback(() => setGroupAction(null), []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const updateActiveGroup = useCallback((group: GroupOption | null) => setActiveGroup(group), []);
  const refreshHome = useCallback(() => setHomeReload((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await fetch('/api/me', { credentials: 'same-origin', signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json() as MeResponse;
        const groups = data.groups ?? [];
        setProfile((current) => ({
          ...current,
          id: data.user.id,
          display_name: data.user.displayName,
          phone: data.user.phone,
          payment_means: data.user.paymentMeans,
        }));
        setGroups(groups);
        const savedId = localStorage.getItem('kifkif.activeGroup');
        const selected = groups.find((group) => group.id === savedId) ?? groups[0] ?? null;
        setActiveGroup(selected);
      } catch {
        if (!controller.signal.aborted) {
          setGroups([]);
          setActiveGroup(null);
        }
      }
    }
    void loadAccount();
    return () => controller.abort();
  }, [initialUser.id, homeReload]);

  useEffect(() => {
    let active = true;
    void startNativePush((token) => {
      nativeToken.current = token;
      void saveNativeDeviceToken(token).catch((error) => console.error('Could not save FCM token', error));
    }, (route) => navigate(route)).then((stop) => {
      if (active) stopNativePush.current = stop;
      else void stop();
    });
    return () => {
      active = false;
      const stop = stopNativePush.current;
      stopNativePush.current = null;
      if (stop) void stop();
    };
  }, [initialUser.id, navigate]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const handleAddClick = useCallback(() => {
    if (addAction) {
      addAction();
      return;
    }
    if (activeGroup && activeGroup.memberCount >= 2) {
      setExpenseGroup({ id: activeGroup.id, userId: profile.id });
      return;
    }
    setToast("Invite d'abord tes colocs avec ton code d'invitation.");
    navigate('/');
  }, [activeGroup, addAction, navigate, profile.id]);

  function selectGroup(groupId: string) {
    const selected = groups.find((group) => group.id === groupId) ?? null;
    if (!selected) return;
    localStorage.setItem('kifkif.activeGroup', groupId);
    setActiveGroup(selected);
    setProfileOpen(false);
    setHomeReload((value) => value + 1);
    navigate('/');
  }

  async function logout() {
    if (nativeToken.current) {
      await deleteNativeDeviceToken(nativeToken.current).catch((error) => console.error('Could not delete FCM token', error));
      nativeToken.current = null;
    }
    const stop = stopNativePush.current;
    stopNativePush.current = null;
    if (stop) await stop();
    const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    if (!response.ok) {
      setToast('Impossible de fermer la session. Réessaie.');
      return;
    }
    onLogout();
  }

  function handleGroupActionSuccess(group: GroupSummary) {
    const selected = { ...group, inviteCode: group.inviteCode };
    localStorage.setItem('kifkif.activeGroup', selected.id);
    setActiveGroup(selected);
    setGroupAction(null);
    setToast(group.memberCount === 1 ? 'Coloc créée. Partage ton code.' : 'Tu as rejoint la coloc.');
    setHomeReload((value) => value + 1);
    navigate('/', { replace: true });
  }

  return (
    <div className="authenticated-shell">
      <Outlet context={{
        setAddAction,
        setPendingCount,
        setExpenseGroup,
        setActiveGroup: updateActiveGroup,
        setProfileOpen,
        openGroupAction: setGroupAction,
        groups,
        profile,
        activeGroup,
        setProfile,
        setToast,
        refreshHome,
        homeReload,
      }} />
      <BottomNavigation onAddClick={handleAddClick} pendingCount={pendingCount} />
      {expenseGroup && (
        <NewExpenseSheet
          currentUserId={expenseGroup.userId}
          groupId={expenseGroup.id}
          initialExpense={expenseGroup.initialExpense}
          onClose={closeExpenseSheet}
          onCreated={(message) => {
            setExpenseGroup(null);
            setToast(message);
            setHomeReload((value) => value + 1);
            navigate(expenseGroup.initialExpense ? '/depenses' : '/', { replace: true });
          }}
          onToast={setToast}
        />
      )}
      {groupAction && (
        <GroupActionSheet action={groupAction} onClose={closeGroupAction} onSuccess={handleGroupActionSuccess} />
      )}
      {profileOpen && (
        <ProfileSheet
          activeGroupId={activeGroup?.id ?? null}
          groups={groups}
          onClose={closeProfile}
          onLogout={() => void logout()}
          onMethodsUpdated={(methods) => {
            setProfile((current) => ({ ...current, payment_means: methods }));
            setHomeReload((value) => value + 1);
          }}
          onProfileUpdated={(nextProfile) => {
            setProfile(nextProfile);
            setHomeReload((value) => value + 1);
          }}
          onSelectGroup={selectGroup}
          onToast={setToast}
          profile={profile}
        />
      )}
      {toast && <div className="home-toast" role="status">{toast}</div>}
    </div>
  );
}
