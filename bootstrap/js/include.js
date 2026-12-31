(async () => {
  const header = document.getElementById("header");
  if (!header) return;
  try {
    const response = await fetch("./components/heager.html");
    if (!response.ok) throw new Error("HTTP " + response.status);
    header.innerHTML = await response.text();
  } catch (error) {
    console.error("헤더 로딩 실패", error);
    header.textContent = "회원가입 예제";
  }
})();
