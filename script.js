document.addEventListener("DOMContentLoaded", () => {
  // ✅ 단어 5개 (요청하신 것 그대로)
  const words = [
    { en: "learn",    ko: "배우다" },
    { en: "practice", ko: "연습하다" },
    { en: "stay",     ko: "머무르다" },
    { en: "tomorrow", ko: "내일" },
    { en: "vacation", ko: "방학" }
  ];

  // ✅ 암기: 한 단어당 2초
  const FLASH_TIME = 2000;

  // mode: idle | flash | test | result | done
  let mode = "idle";
  let flashIndex = 0;
  let timer = null;

  let userAnswers = Array(words.length).fill("");
  let wrongIndexes = [];
  let correctCount = 0;

  // DOM
  const modeText = document.getElementById("modeText");
  const wordText = document.getElementById("wordText");
  const meaningText = document.getElementById("meaningText");
  const progressText = document.getElementById("progressText");

  const startBtn = document.getElementById("startBtn");
  const submitBtn = document.getElementById("submitBtn");

  const norm = (s) => (s || "").toLowerCase().replace(/\s+/g, "");

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  // ✅ 영어 발음(TTS) — 암기 단계에서만 사용
  function speakEnglish(text) {
    try {
      if (!("speechSynthesis" in window)) return;

      // 겹쳐서 읽는 것 방지
      window.speechSynthesis.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US";
      utter.rate = 0.95;  // 약간 또박또박
      utter.pitch = 1.0;

      window.speechSynthesis.speak(utter);
    } catch (_) {
      // TTS가 막혀도 앱은 계속 동작하도록 조용히 무시
    }
  }

  function setProgress(text) {
    progressText.textContent = text;
  }

  /* ========== 1) 암기(전체: 2초 + 발음) ========== */
  function startFlash() {
    clearTimer();
    mode = "flash";
    flashIndex = 0;

    userAnswers = Array(words.length).fill("");
    wrongIndexes = [];
    correctCount = 0;

    submitBtn.disabled = true;
    submitBtn.textContent = "제출";

    showFlashCard();
  }

  function showFlashCard() {
    const w = words[flashIndex];

    modeText.textContent = "암기 모드 (2초 + 발음)";
    wordText.textContent = w.en;
    meaningText.textContent = w.ko;
    setProgress(`암기 ${flashIndex + 1} / ${words.length}`);

    // ✅ 암기 화면에서만 영어 단어 발음
    speakEnglish(w.en);

    timer = setTimeout(() => {
      flashIndex++;
      if (flashIndex < words.length) {
        showFlashCard();
      } else {
        startTest();
      }
    }, FLASH_TIME);
  }

  /* ========== 2) 테스트(한 화면에 전부) ========== */
  function startTest() {
    clearTimer();
    mode = "test";

    modeText.textContent = "테스트 (한글 뜻 → 영어 쓰기)";
    wordText.textContent = "1~5번을 모두 작성 후 제출하세요";
    setProgress(`${words.length}문항`);

    let html = "";
    words.forEach((w, i) => {
      html += `
        <div class="test-item">
          <div><b>${i + 1}번.</b> ${w.ko}</div>
          <input class="test-input" id="answer-${i}" type="text" placeholder="">
        </div>
      `;
    });

    meaningText.innerHTML = html;
    submitBtn.disabled = false;
    submitBtn.textContent = "제출";
  }

  function collectAnswersFromTest() {
    words.forEach((_, i) => {
      const el = document.getElementById(`answer-${i}`);
      userAnswers[i] = el ? el.value.trim() : "";
    });
  }

  /* ========== 3) 결과(항상 전체 표시 + 오답 재쓰기) ========== */
  function showResult() {
    mode = "result";
    collectAnswersFromTest();

    correctCount = 0;
    wrongIndexes = [];

    let html = `<div><b>📊 결과 확인 (1~${words.length}번)</b></div>`;
    html += `<div class="hr"></div>`;

    words.forEach((w, i) => {
      const isCorrect = norm(userAnswers[i]) === norm(w.en);
      if (isCorrect) correctCount++;
      else wrongIndexes.push(i);

      html += `
        <div class="test-item">
          <div><b>${i + 1}번.</b> ${w.ko}</div>
          <div style="margin-top:6px; color:#ddd;">
            - 내 답: ${userAnswers[i] || "(빈칸)"} ${isCorrect ? "✅" : "❌"}<br>
            - 정답: ${w.en}
          </div>
        </div>
      `;
    });

    if (wrongIndexes.length > 0) {
      html += `<div class="hr"></div>`;
      html += `<div><b>❌ 틀린 문제 다시 한 번 쓰기</b></div>`;
      html += `<div style="color:#aaa; font-size:12px; margin:6px 0 10px;">
                아래 오답만 영어로 다시 입력한 뒤 “재제출”을 누르세요.
              </div>`;

      wrongIndexes.forEach((i) => {
        html += `
          <div class="test-item">
            <div><b>${i + 1}번.</b> ${words[i].ko} <span style="color:#aaa;">(정답: ${words[i].en})</span></div>
            <input class="test-input" id="retry-${i}" type="text" placeholder="">
          </div>
        `;
      });

      submitBtn.textContent = "재제출";
      setProgress(`${correctCount} / ${words.length}`);
    } else {
      // 다 맞아도 결과를 보여준 뒤, 버튼 눌러 마무리로
      submitBtn.textContent = "마무리";
      setProgress(`${correctCount} / ${words.length}`);
    }

    meaningText.innerHTML = html;
    wordText.textContent = "결과 화면";
    modeText.textContent = "결과";
    submitBtn.disabled = false;
  }

  function retrySubmit() {
    // 오답이 없으면 마무리로
    if (wrongIndexes.length === 0) {
      finish();
      return;
    }

    let allCorrect = true;
    for (const i of wrongIndexes) {
      const el = document.getElementById(`retry-${i}`);
      const v = el ? el.value.trim() : "";
      if (norm(v) !== norm(words[i].en)) {
        allCorrect = false;
        break;
      }
    }

    if (allCorrect) {
      finish();
    } else {
      alert("아직 틀린 단어가 있어요. 오답만 다시 확인해 주세요!");
    }
  }

  /* ========== 4) 마무리 ========== */
  function finish() {
    mode = "done";
    modeText.textContent = "완료";
    wordText.textContent = "🎉 Good job!";
    meaningText.innerHTML = `<div class="score">${correctCount} / ${words.length}</div>`;
    setProgress("");
    submitBtn.disabled = true;
    submitBtn.textContent = "제출";
  }

  /* ========== 이벤트 ========== */
  startBtn.addEventListener("click", () => {
    // 사용자의 클릭(제스처)로 시작하면 TTS가 더 잘 동작합니다.
    startFlash();
  });

  submitBtn.addEventListener("click", () => {
    if (mode === "test") showResult();
    else if (mode === "result") retrySubmit();
  });

  // 초기 상태
  setProgress(`0 / ${words.length}`);
});
