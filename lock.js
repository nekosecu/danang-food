/* Личная ссылка вида #k=... открывает полную версию. Данные в full.bin зашифрованы (AES-256-GCM), ключа на сервере нет. Без ключа открывается общая карта из OpenStreetMap. */
window.dnLock = (() => {
  let mem = null;
  const store = {get() { try { return localStorage.getItem('dn-key') } catch { return mem } }, set(v) { mem = v; try { v ? localStorage.setItem('dn-key', v) : localStorage.removeItem('dn-key') } catch {} }};
  const parse = s => { s = String(s).trim(); return (s.match(/[#&?]k=([\w-]{43})(?![\w-])/) || s.match(/^(?:k=)?([\w-]{43})$/) || [])[1] || null };
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, solo = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  // iPhone хранит данные приложения отдельно от Safari, поэтому там ключ остаётся в адресе и попадает в ярлык
  if (ios) document.querySelector('link[rel=manifest]')?.remove();
  const fresh = parse(location.hash); if (fresh && (!ios || solo)) history.replaceState(null, '', location.pathname + location.search);
  addEventListener('hashchange', () => { const k = parse(location.hash); if (k) { store.set(k); location.reload() } });
  async function decrypt(blob, key) {
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0)), b = await blob.arrayBuffer(), k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    let gz; try { gz = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b.slice(0, 12)}, k, b.slice(12)) } catch { throw Object.assign(Error('key'), {why: 'wrong'}) }
    return JSON.parse(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  const able = () => typeof DecompressionStream === 'function' && !!globalThis.crypto?.subtle, keep = () => navigator.serviceWorker?.ready.then(r => r.active?.postMessage('full')).catch(() => {});
  const L = {
    bad: '',
    async open(load) {
      const base = JSON.parse(await (await load('base.json')).text()), keys = [...new Set([fresh, store.get()].filter(Boolean))];
      if (keys.length && !able()) L.bad = 'old';
      else if (keys.length) {
        let blob = null; try { blob = await load('full.bin') } catch { L.bad = 'net' }
        for (const k of blob ? keys : []) try { const d = await decrypt(blob, k); store.set(k); L.bad = ''; keep(); return [d.meta, base, d.places] } catch (e) { L.bad = e.why || 'net' }
        if (L.bad === 'wrong') store.set(null);
      }
      return [{open: true}, base, JSON.parse(await (await load('open.json')).text()).places];
    },
    async enter(text) {
      const k = parse(text); if (!k) return 'wrong'; if (!able()) return 'old';
      let r; try { r = await fetch('full.bin'); if (!r.ok) return 'net' } catch { return 'net' }
      try { await decrypt(await r.blob(), k) } catch (e) { return e.why || 'net' } store.set(k); return '';
    },
    link: () => location.origin + location.pathname + '#k=' + store.get(),
    forget() { store.set(null); try { localStorage.removeItem('dn-f') } catch {} }
  };
  return L;
})();
