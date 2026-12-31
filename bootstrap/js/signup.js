(() => {
  const form = document.getElementById("signupForm");
  if (!form) return;
  form.addEventListener("submit", event => {
    event.preventDefault();
    form.reset();
    document.getElementById("signupStatus").textContent = "예제 양식이 정상적으로 처리되었습니다. 입력 정보는 저장하지 않았습니다.";
  });
})();
