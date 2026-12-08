import type { FirebaseOptions } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'
import type { FirebaseStorage } from 'firebase/storage'

const config: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const requiredConfigValues = [
  config.apiKey,
  config.authDomain,
  config.projectId,
  config.storageBucket,
  config.appId,
]

export const firebaseConfigured = requiredConfigValues.every((value) => value?.trim())

export type FirebaseClient = {
  auth: Auth
  db: Firestore
  storage: FirebaseStorage
}

let firebaseClientPromise: Promise<FirebaseClient> | undefined

export function getFirebaseClient(): Promise<FirebaseClient> {
  if (!firebaseConfigured) {
    throw new Error('Firebase is not configured. Copy web/.env.example to web/.env.local and set the Firebase Web App values.')
  }

  firebaseClientPromise ??= Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
    import('firebase/storage'),
  ]).then(([appSdk, authSdk, firestoreSdk, storageSdk]) => {
    const app = appSdk.getApps()[0] ?? appSdk.initializeApp(config)
    const auth = authSdk.getAuth(app)
    const db = firestoreSdk.getFirestore(app)
    const storage = storageSdk.getStorage(app)

    if (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
      authSdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
      firestoreSdk.connectFirestoreEmulator(db, '127.0.0.1', 8080)
      storageSdk.connectStorageEmulator(storage, '127.0.0.1', 9199)
    }

    return { auth, db, storage }
  })

  return firebaseClientPromise
}
