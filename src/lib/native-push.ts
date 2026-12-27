import { Capacitor } from '@capacitor/core';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import type { PluginListenerHandle } from '@capacitor/core';

type NativePlatform = 'android' | 'ios';

export function isNativeApp() {
	return Capacitor.isNativePlatform();
}

export async function saveNativeDeviceToken(token: string) {
	const platform = Capacitor.getPlatform();
	if (platform !== 'android' && platform !== 'ios') return;
	const response = await fetch('/api/devices', {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ token, platform: platform as NativePlatform }),
	});
	if (!response.ok) throw new Error('DEVICE_REGISTRATION_FAILED');
}

export async function deleteNativeDeviceToken(token: string) {
	await fetch('/api/devices', {
		method: 'DELETE',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ token }),
	});
}

export async function startNativePush(onToken: (token: string) => void, onRoute: (route: string) => void) {
	if (!isNativeApp()) return async () => {};

	const handles: PluginListenerHandle[] = [];
	try {
		handles.push(await FirebaseMessaging.addListener('tokenReceived', ({ token }) => onToken(token)));
		handles.push(await FirebaseMessaging.addListener('notificationActionPerformed', ({ notification }) => {
			const data = notification.data;
			const route = data && typeof data === 'object' ? (data as Record<string, unknown>).route : null;
			if (typeof route === 'string' && route.startsWith('/') && !route.startsWith('//')) onRoute(route);
		}));

		let permission = await FirebaseMessaging.checkPermissions();
		if (permission.receive === 'prompt' || permission.receive === 'prompt-with-rationale') {
			permission = await FirebaseMessaging.requestPermissions();
		}
		if (permission.receive === 'granted') {
			if (Capacitor.getPlatform() === 'android') {
				await FirebaseMessaging.createChannel({
					id: 'kifkif',
					name: 'Notifications KifKif',
					description: 'Dépenses et remboursements de tes colocations',
					importance: 4,
					visibility: 1,
					vibration: true,
				});
			}
			const { token } = await FirebaseMessaging.getToken();
			onToken(token);
		}
	} catch (error) {
		console.error('Could not start native push notifications', error);
	}

	return async () => {
		await Promise.allSettled(handles.map((handle) => handle.remove()));
	};
}
