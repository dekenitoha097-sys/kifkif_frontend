# kifkif_frontend

## Lancer en local

```bash
pnpm install
pnpm dev            # web, http://localhost:5173
pnpm android:run    # build + sync + installation sur le téléphone branché en USB
```

## Publier une bêta Android

Version : `versionCode` / `versionName` dans `android/app/build.gradle`.
**Augmenter `versionCode` de 1 à chaque nouvel envoi** (Play refuse un code déjà utilisé).

### 1. Clé de signature (une seule fois)

```powershell
mkdir C:\dev\keys
keytool -genkeypair -v -keystore C:\dev\keys\kifkif-release.jks -alias kifkif -keyalg RSA -keysize 2048 -validity 10000
```

Puis copier `android/keystore.properties.example` en `android/keystore.properties` et le remplir.
Ces deux fichiers sont ignorés par Git. **Sauvegarder le .jks et ses mots de passe hors du PC**
(gestionnaire de mots de passe) : sans eux, impossible de publier une mise à jour de l'app.

### 2. Construire

```bash
pnpm android:aab    # pour Google Play  -> android/app/build/outputs/bundle/release/app-release.aab
pnpm android:apk    # à envoyer en direct -> android/app/build/outputs/apk/release/app-release.apk
```

Il faut `JAVA_HOME` sur le JDK d'Android Studio (`C:\Program Files\Android\Android Studio\jbr`).
