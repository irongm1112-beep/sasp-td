// Relie le site à Firebase (base de données, comptes, fichiers).
// Ne pas modifier : la configuration se fait dans config.js.
(function () {
  const CFG = window.SASP_CONFIG || {};
    const configured = !!(window.firebase && CFG.firebase && CFG.firebase.apiKey && !/COLLE_ICI/.test(CFG.firebase.apiKey));
  let fs = null, auth = null;
  if (configured) {
    try {
      firebase.initializeApp(CFG.firebase);
      fs = firebase.firestore();
      try { fs.settings({ ignoreUndefinedProperties: true, merge: true }); } catch (e) {}
      auth = firebase.auth();
    } catch (e) { console.error('Firebase', e); fs = null; }
  }

  // ---------- base de données (même interface que la version Claude) ----------
  const errOf = x => ({ code: x && x.code === 'permission-denied' ? 'invalid_argument' : 'unavailable', message: String(x && x.message || x) });
  const wDoc = s => ({ id: s.id, exists: s.exists, data: () => s.data(), metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } });
  const wQS = q => ({ docs: q.docs.map(wDoc), size: q.size, empty: q.empty, metadata: { fromCache: q.metadata.fromCache, hasPendingWrites: q.metadata.hasPendingWrites } });
  function docRef(r) {
    return {
      id: r.id, path: r.path,
      get: async () => wDoc(await r.get()),
      set: d => r.set(d).catch(x => { throw errOf(x); }),
      update: d => r.update(d).catch(x => { throw errOf(x); }),
      delete: () => r.delete().catch(x => { throw errOf(x); }),
      onSnapshot: (n, e) => r.onSnapshot(s => n(wDoc(s)), x => e && e(errOf(x))),
      collection: p => colRef(r.collection(p))
    };
  }
  function colRef(c) {
    return {
      path: c.path,
      doc: id => docRef(id ? c.doc(id) : c.doc()),
      add: async d => docRef(await c.add(d)),
      get: async () => wQS(await c.get()),
      onSnapshot: (n, e) => c.onSnapshot(q => n(wQS(q)), x => e && e(errOf(x)))
    };
  }
  const db = fs ? { doc: p => docRef(fs.doc(p)), collection: p => colRef(fs.collection(p)) } : null;

  // ---------- connexion instructeur par code d'accès commun ----------
  let cur = null, insOk = false, who = null, seq = 0;
  const listeners = [];
  const notifyAll = () => listeners.forEach(f => f());
  let resolveReady; const ready = new Promise(r => resolveReady = r);
  async function probe(u) {
    if (!u) return false;
    try { await fs.collection('td/private/workshops').limit(1).get(); return true; } catch (e) { return false; }
  }
  async function loadWho(u) {
    try { const s = await fs.doc('people/' + u.uid).get(); who = s.exists ? s.data() : null; } catch (e) { who = null; }
  }
  if (auth) {
    auth.onAuthStateChanged(async u => {
      const my = ++seq;
      if (!u) {
        cur = null; insOk = false; who = null;
        try { await auth.signInAnonymously(); } catch (e) { resolveReady(); notifyAll(); }
        return;
      }
      const ok = await probe(u);
      if (ok) await loadWho(u);
      if (my !== seq) return;
      cur = u; insOk = ok; if (!ok) who = null;
      resolveReady(); notifyAll();
    });
  } else resolveReady();

  const user = {
    id: async () => cur ? cur.uid : null,
    me: async () => ({ id: cur ? cur.uid : null }),
    canEdit: async () => insOk,
    isOwner: async () => false,
    can: async () => null,
    who: () => who,
    onChange: f => listeners.push(f),
    profiles: async ids => {
      const out = {};
      await Promise.all(ids.map(async id => {
        try { const s = await fs.doc('people/' + id).get(); const d = s.exists ? s.data() : null; out[id] = { name: d ? (d.name + (d.matricule ? ' (' + d.matricule + ')' : '')) : '' }; }
        catch (e) { out[id] = { name: '' }; }
      }));
      return out;
    },
    // Connexion : la base n'accepte la session que si le code est le bon
    login: async (name, matricule, code) => {
      if (!cur) throw { code: 'no-auth' };
      try { await fs.doc('sessions/' + cur.uid).set({ name, matricule, code, at: Date.now() }); }
      catch (e) { throw { code: 'bad-code' }; }
      try { await fs.doc('people/' + cur.uid).set({ name, matricule, at: Date.now() }); } catch (e) {}
      insOk = await probe(cur); if (insOk) await loadWho(cur);
      notifyAll();
      if (!insOk) throw { code: 'bad-code' };
    },
    logout: async () => {
      try { if (cur) await fs.doc('sessions/' + cur.uid).delete(); } catch (e) {}
      insOk = false; who = null; notifyAll();
    },
    // Changer le code commun (tout instructeur connecté)
    changeCode: async code => {
      const s = await fs.doc('sessions/' + cur.uid).get();
      const mine = s.exists ? s.data() : {};
      await fs.doc('secret/code').set({ code, at: Date.now(), by: cur.uid });
      await fs.doc('sessions/' + cur.uid).set({ ...mine, code, at: Date.now() });
    },
    recheck: async () => { const ok = await probe(cur); if (ok !== insOk) { insOk = ok; if (!ok) who = null; notifyAll(); } return ok; }
  };

  // ---------- fichiers et images (stockés dans la base, gratuit) ----------
  const LIMIT = 700 * 1024;
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const cache = {}, pending = {};
  let notifyT = null;
  const notify = () => { clearTimeout(notifyT); notifyT = setTimeout(() => window.SASP_onAsset && window.SASP_onAsset(), 60); };
  const readAsDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  async function shrinkImage(file) {
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') return file.size <= LIMIT ? readAsDataURL(file) : null;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      for (const [max, q] of [[1600, .85], [1280, .8], [1024, .75], [800, .7], [640, .65]]) {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        let d = cv.toDataURL('image/webp', q);
        if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', q);
        if (d.length * 0.75 <= LIMIT) return d;
      }
      return null;
    } finally { URL.revokeObjectURL(url); }
  }
  const assets = fs ? {
    upload: async file => {
      if (!cur) throw { code: 'unavailable' };
      let data = file.type.startsWith('image/') ? await shrinkImage(file) : (file.size <= LIMIT ? await readAsDataURL(file) : null);
      if (!data) throw { code: 'too_large', message: 'Fichier trop lourd (700 Ko max hors images). Mets plutôt un lien.' };
      const ref = fs.collection('assets').doc();
      await ref.set({ data, type: file.type || '', name: file.name || '', by: cur.uid, at: Date.now() });
      return { id: ref.id, url: '', sizeBytes: file.size, contentType: file.type };
    },
    list: async () => ({ assets: [], usage: {} }),
    delete: async id => fs.doc('assets/' + id).delete()
  } : null;
  // URL utilisable tout de suite (vide pendant le chargement, puis la page se redessine)
  function assetUrl(id) {
    if (!id) return BLANK;
    if (cache[id]) return cache[id];
    if (!pending[id] && fs) {
      pending[id] = fs.doc('assets/' + id).get().then(async s => {
        if (!s.exists) return;
        const blob = await (await fetch(s.data().data)).blob();
        cache[id] = URL.createObjectURL(blob); notify();
      }).catch(() => {});
    }
    return BLANK;
  }
  window.SASP = { assetUrl, assetReady: id => !!cache[id], BLANK, user, configured };

  // ---------- téléchargements ----------
  const downloads = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
      return { status: 'saved' };
    }
  };

  window.claude = {
    use: async k => {
      await ready;
      return ({ db, user: fs ? user : null, assets, downloads })[k] || null;
    }
  };
})();
