// Admin login: email → 6-digit code → session cookie (admin/src/auth.js), then back to the page that asked for it.
(() => {
  const $ = id => document.getElementById(id);
  const stepEmail = $('step-email'), stepCode = $('step-code');
  const emailInput = $('email'), emailError = $('email-error'), codeError = $('code-error');
  const digits = [...document.querySelectorAll('.lg__digit')], digitsBox = $('digits');
  const resend = $('resend'), change = $('change'), devCode = $('dev-code');
  let email = '', cooldown = 0, timer = null;

  // only go back to our own admin pages
  const next = (() => {
    const n = new URLSearchParams(location.search).get('next') || '';
    return /^\/admin(\/[^/]|\/?$)/.test(n) && !n.startsWith('/admin/login') ? n : '/admin/';
  })();

  async function post(path, body) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    let res;
    try { res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', signal: ctl.signal }); }
    catch { throw new Error(ctl.signal.aborted ? 'Koneksi terlalu lambat, server belum menjawab. Coba lagi.' : 'Tidak terhubung ke server. Cek koneksi internet, lalu coba lagi.'); }
    finally { clearTimeout(t); }
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan. Coba lagi.');
    return data;
  }

  const showError = (el, msg, field) => { el.textContent = msg; el.hidden = !msg; if (field) field.setAttribute('aria-invalid', msg ? 'true' : 'false'); };
  // the button says what it is waiting for: "Mengirim kode…" / "Memeriksa…" (after 3 s, that it is still going)
  const busy = (form, on, label) => {
    const b = form.querySelector('.lg__btn'), t = b.querySelector('span');
    b.disabled = on; b.classList.toggle('is-busy', on); b.setAttribute('aria-busy', String(on));
    clearTimeout(b._slow);
    if (on) { b._label ??= t.textContent; t.textContent = label; b._slow = setTimeout(() => { t.textContent = `Masih ${label.charAt(0).toLowerCase()}${label.slice(1)}`; }, 3000); }
    else if (b._label) t.textContent = b._label;
  };

  // already signed in? straight to the dashboard
  fetch('/api/auth/session', { credentials: 'same-origin' }).then(r => r.json()).then(d => { if (d.email) location.replace(next); }).catch(() => {});

  // ---- step 1: email
  async function sendCode() {
    const data = await post('/api/auth/request', { email });
    devCode.hidden = !data.dev_code;
    devCode.textContent = data.dev_code ? `Mode lokal — kodenya: ${data.dev_code}` : '';
    startCooldown();
  }

  stepEmail.addEventListener('submit', async e => {
    e.preventDefault();
    email = emailInput.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(emailError, 'Tulis alamat email yang benar.', emailInput);
    showError(emailError, '', emailInput);
    busy(stepEmail, true, 'Mengirim kode…');
    try {
      await sendCode();
      $('sent-to').textContent = email;
      stepEmail.hidden = true; stepCode.hidden = false;
      clearDigits(); digits[0].focus();
    } catch (err) {
      showError(emailError, err.message, emailInput);
    } finally {
      busy(stepEmail, false);
    }
  });

  // ---- step 2: the code
  const code = () => digits.map(d => d.value).join('');
  function clearDigits() { digits.forEach(d => { d.value = ''; d.classList.remove('is-filled'); }); digitsBox.classList.remove('is-invalid'); showError(codeError, ''); }
  function fill(str, from = 0) {
    const chars = str.replace(/\D/g, '').slice(0, 6 - from).split('');
    chars.forEach((c, i) => { digits[from + i].value = c; digits[from + i].classList.add('is-filled'); });
    const last = Math.min(from + chars.length, 5);
    digits[last].focus();
    if (code().length === 6) stepCode.requestSubmit();
  }

  digits.forEach((d, i) => {
    d.addEventListener('input', () => {
      const v = d.value.replace(/\D/g, '');
      if (v.length > 1) { d.value = ''; fill(v, i); return; }      // autofill / typing fast into one box
      d.value = v; d.classList.toggle('is-filled', !!v);
      digitsBox.classList.remove('is-invalid'); showError(codeError, '');
      if (v && i < 5) digits[i + 1].focus();
      if (code().length === 6) stepCode.requestSubmit();
    });
    d.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !d.value && i > 0) { digits[i - 1].focus(); digits[i - 1].value = ''; e.preventDefault(); }
      if (e.key === 'ArrowLeft' && i > 0) digits[i - 1].focus();
      if (e.key === 'ArrowRight' && i < 5) digits[i + 1].focus();
    });
    d.addEventListener('paste', e => { e.preventDefault(); fill(e.clipboardData.getData('text'), i); });
    d.addEventListener('focus', () => d.select());
  });

  stepCode.addEventListener('submit', async e => {
    e.preventDefault();
    if (code().length !== 6) { digitsBox.classList.add('is-invalid'); return showError(codeError, 'Isi 6 digit kodenya.'); }
    busy(stepCode, true, 'Memeriksa kode…');
    try {
      await post('/api/auth/verify', { email, code: code() });
      stepCode.querySelector('.lg__btn span').textContent = 'Berhasil, membuka dashboard…';
      location.replace(next);
    } catch (err) {
      digitsBox.classList.add('is-invalid'); showError(codeError, err.message);
      digits.forEach(d => { d.value = ''; d.classList.remove('is-filled'); }); digits[0].focus();
      busy(stepCode, false);
    }
  });

  // resend (30 s apart) and change email
  function startCooldown() {
    cooldown = 30; clearInterval(timer);
    const tick = () => {
      resend.disabled = cooldown > 0;
      resend.textContent = cooldown > 0 ? `Kirim ulang kode (${cooldown})` : 'Kirim ulang kode';
      if (cooldown-- <= 0) clearInterval(timer);
    };
    tick(); timer = setInterval(tick, 1000);
  }
  resend.addEventListener('click', async () => {
    try { await sendCode(); clearDigits(); digits[0].focus(); } catch (err) { showError(codeError, err.message); }
  });
  change.addEventListener('click', () => {
    stepCode.hidden = true; stepEmail.hidden = false; devCode.hidden = true; emailInput.focus(); emailInput.select();
  });
})();
