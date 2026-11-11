const assert = require('node:assert/strict');
const { test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase/app');
// Use the same native persistence implementation that Metro selects on Android.
const {
  connectAuthEmulator, createUserWithEmailAndPassword, getReactNativePersistence, initializeAuth,
  inMemoryPersistence, setPersistence, signInWithEmailAndPassword, signOut,
} = require('../node_modules/@firebase/auth/dist/rn/index.js');

test('React Native Firebase remembers a session across restarts and clears it on logout or memory-only login',
  { skip: !process.env.FIREBASE_AUTH_EMULATOR_HOST }, async () => {
    const local = new Map();
    const persistence = getReactNativePersistence({
      getItem: async key => local.get(key) ?? null,
      setItem: async (key, value) => { local.set(key, value); },
      removeItem: async key => { local.delete(key); },
    });
    const config = { apiKey: 'demo-key', appId: 'demo-session', projectId: 'demo-ligtas-tests' };
    const email = 'remember-first@example.test';
    const otherEmail = 'remember-second@example.test';
    const password = 'Test-password-123';
    async function launch() {
      const app = initializeApp(config, 'restart-test');
      const auth = initializeAuth(app, { persistence });
      connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
      await auth.authStateReady();
      return { app, auth };
    }
    let current = await launch();
    try {
      const first = await createUserWithEmailAndPassword(current.auth, email, password);
      assert.ok(local.size);
      assert.ok([...local.values()].every(value => !value.includes(password)));
      await deleteApp(current.app);
      current = await launch();
      assert.equal(current.auth.currentUser.uid, first.user.uid);

      await signOut(current.auth);
      await deleteApp(current.app);
      current = await launch();
      assert.equal(current.auth.currentUser, null);
      await setPersistence(current.auth, inMemoryPersistence);
      const second = await createUserWithEmailAndPassword(current.auth, otherEmail, password);
      assert.notEqual(first.user.uid, second.user.uid);
      await deleteApp(current.app);
      current = await launch();
      assert.equal(current.auth.currentUser, null);
      const original = await signInWithEmailAndPassword(current.auth, email, password);
      assert.equal(original.user.uid, first.user.uid);
    } finally {
      await signOut(current.auth);
      await deleteApp(current.app);
    }
  });
