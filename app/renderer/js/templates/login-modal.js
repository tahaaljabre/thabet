(function mountLoginModal() {
  const standaloneParam = new URLSearchParams(window.location.search).get('standalone');
  if (standaloneParam) {
    document.documentElement.classList.add('standalone-os-window');
    if (document.body) {
      document.body.classList.add('standalone-os-window');
      document.body.dataset.standalone = standaloneParam;
    }
    return;
  }

  const root = document.getElementById('login-modal-root');
  if (!root) return;

  root.innerHTML = `
    <div id="login-modal"
      style="position:fixed; inset:0; background:var(--bg-color, #f8fafc); z-index:99999; display:flex; align-items:center; justify-content:center; flex-direction:column;">
      <div style="background:#fff; padding:40px; border-radius:12px; box-shadow:0 10px 25px rgba(0,0,0,0.1); width:400px; text-align:center;">
        <img src="renderer/assets/icon.png" id="login-logo" alt="شعار التطبيق"
          style="width:100px; height:100px; border-radius:50%; margin-bottom:20px; display:none;">
        <h2 id="login-title" style="margin-bottom:10px; color:var(--text-color);">تسجيل الدخول</h2>
        <p id="login-desc" style="margin-bottom:25px; color:var(--muted); font-size:14px;"></p>

        <div style="margin-bottom:15px; text-align:right;">
          <label for="login-user-select" id="login-user-label" style="display:block; margin-bottom:5px; font-size:14px; color:var(--muted);" data-i18n="username"></label>
          <select id="login-user-select" class="form-control" autocomplete="username" style="width:100%; box-sizing:border-box;" disabled></select>
          <input type="text" id="login-username" class="form-control" autocomplete="username" style="width:100%; box-sizing:border-box;" hidden>
        </div>

        <div style="margin-bottom:15px; text-align:right;">
          <label for="login-year-select" style="display:block; margin-bottom:5px; font-size:14px; color:var(--muted);" data-i18n="login_financial_year"></label>
          <select id="login-year-select" class="form-control" style="width:100%; box-sizing:border-box;"></select>
        </div>

        <div style="margin-bottom:25px; text-align:right;">
          <label for="login-password" style="display:block; margin-bottom:5px; font-size:14px; color:var(--muted);" data-i18n="login_password"></label>
          <input type="password" id="login-password" class="form-control" placeholder="أدخل كلمة المرور" autocomplete="current-password"
            style="width:100%; box-sizing:border-box;">
        </div>

        <button id="btn-login-action" class="btn-submit" style="width:100%; padding:12px; font-size:16px;" disabled data-i18n="login_button">دخول</button>
        <button type="button" id="btn-login-retry" class="btn-submit" data-i18n="login_retry" hidden></button>
        <div id="login-error" role="alert" style="color:var(--red); margin-top:15px; font-size:14px;" hidden></div>
      </div>
    </div>`;
})();
