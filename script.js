const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// 탑바: 화면 위에 고정. 글자마다 뒤에 있는 배경이 어두우면 흰색으로 바뀐다
const barItems = $$(".topbar [data-bar]");
const toneAreas = $$("[data-tone]");
const updateTone = () => {
  const areas = toneAreas.map((area) => ({ tone: area.dataset.tone, until: Number(area.dataset.toneUntil || 1), rect: area.getBoundingClientRect() }));
  barItems.forEach((item) => {
    const box = (item.classList.contains("topbar__logo") ? $("span", item) : item).getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    let tone = "light";
    areas.forEach((area) => {
      const { left, width, top, bottom } = area.rect;
      const right = left + width * area.until;
      if (left <= x && x <= right && top <= y && y < bottom) tone = area.tone;
    });
    item.classList.toggle("is-on-dark", tone === "dark");
  });
};

// 애니메이션: Figma `소개 에니메이션` 섹션의 주석 + 요청 반영. 움직임 줄이기 설정이면 정지된 Figma 화면 그대로 보인다.
let updateMotion = () => {};
let measure = () => {};

if (document.documentElement.classList.contains("motion")) {
  const clamp01 = (n) => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);

  // 화면에 들어오면 재생하고 그대로 유지한다. 그 섹션이 화면에서 완전히 벗어나면
  // 섹션 안의 애니메이션을 한꺼번에 되돌려, 다시 볼 때 또 재생한다.
  // 이동(translate) 중인 위치에 영향받지 않도록 레이아웃 좌표로 판단한다.
  const watched = [];
  const watch = (element, enter, onEnter, onLeave) => watched.push({ element, enter, onEnter, onLeave, section: element.closest("section, footer"), active: false });
  const toggle = (element, name, enter) => watch(element, enter, () => element.classList.add(name), () => element.classList.remove(name));
  const layoutTop = (element) => {
    let top = 0;
    for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
    return top;
  };
  const updateWatched = () => {
    const vh = innerHeight;
    watched.map((item) => {
      const top = layoutTop(item.element) - scrollY;
      const sectionTop = layoutTop(item.section) - scrollY;
      const gone = sectionTop >= vh || sectionTop + item.section.offsetHeight <= 0;
      return { item, top, bottom: top + item.element.offsetHeight, gone };
    }).forEach(({ item, top, bottom, gone }) => {
      if (!item.active && !gone && top < vh * item.enter && bottom > vh * .05) {
        item.active = true;
        item.onEnter();
      } else if (item.active && gone) {
        item.active = false;
        item.onLeave();
      }
    });
  };
  // 여러 개가 한꺼번에 들어와도 gap 간격을 두고 하나씩 나타난다
  const watchInOrder = (elements, enter, gap) => {
    let last = -Infinity;
    elements.forEach((element) => watch(element, enter, () => {
      const start = Math.max(performance.now(), last + gap);
      last = start;
      element.style.setProperty("--seq-delay", `${Math.round(start - performance.now())}ms`);
      element.classList.add("is-in");
    }, () => element.classList.remove("is-in")));
  };

  // 2. 밝은 프레임 마스크 리빌(우→좌)
  const historyFrame = $(".history__frame");
  watch($(".history"), .65, () => historyFrame.classList.add("is-in"), () => historyFrame.classList.remove("is-in"));

  // 3. 카드 순차 등장
  watchInOrder($$(".card"), .8, 500);

  // 5. 이미지 순차 등장 + 가운데 글 순차 등장
  const carryImages = $$(".carry [data-seq]");
  carryImages.forEach((image) => image.style.setProperty("--seq-delay", `${image.dataset.seq * 350}ms`));
  watch($(".carry"), .55,
    () => carryImages.forEach((image) => image.classList.add("is-in")),
    () => carryImages.forEach((image) => image.classList.remove("is-in")));
  // 섹션이 나타나면 글 4개가 이어서 순차 등장한다(더 스크롤하지 않아도 됨).
  // 올라갈 때: 이미 나타나 있다가 화면 아래쪽에 닿으면 하나씩 사라진다
  const carry = $(".carry");
  const specs = $$(".spec");
  let specScroll = scrollY;
  const updateSpecs = () => {
    const up = scrollY < specScroll;
    specScroll = scrollY;
    const vh = innerHeight;
    const reached = layoutTop(carry) - scrollY < vh * .55;
    let order = 0;
    specs.forEach((spec) => {
      const top = layoutTop(spec) - scrollY;
      const shown = spec.classList.contains("is-in");
      if (shown && (!reached || (up && top > vh * .8))) {
        spec.classList.remove("is-in");
      } else if (!shown && reached && !(up && top > vh * .8)) {
        // 화면 위로 지나간 글은 기다리지 않고 나타난 상태로 둔다
        const passed = top + spec.offsetHeight <= 0;
        spec.style.setProperty("--seq-delay", `${passed ? 0 : 350 * order++}ms`);
        spec.classList.add("is-in");
      }
    });
  };

  // 6. 원료가 왼쪽부터 하나씩 위에서 아래로
  toggle($(".nature"), "is-in", .6);
  // 하단 글: 화면에 나타나면 페이드 업 (스크립트가 준비됐을 때만 숨겨 둔다)
  const natureHead = $(".nature__head");
  natureHead.classList.add("is-ready");
  toggle(natureHead, "is-in", .99);

  // 4. 스크롤: 화면 고정 후 08:00 AM → 01:00 PM → 08:00 PM. 한 번 움직이면 한 단계
  const layering = $(".layering");
  const stage = $(".layering__stage");
  const sky = $(".layering__sky");
  const layerSteps = [1, 2, 3].map((n) => ({
    bg: $(`.layering__bg--${n}`),
    copy: $(`.layering__copy--${n}`),
    dot: $(`.layering__dot--${n}`),
    step: $(`.layering__step--${n}`),
    number: $(`.layering__step--${n} .layering__no`),
  }));
  // Figma 좌표: 지난 단계 / 현재 단계 / 다음 단계 (원의 중심 -174, 631)
  const center = { x: -174, y: 631 };
  const polar = (x, y) => {
    const dx = x + 14 - center.x;
    const dy = y + 14 - center.y;
    return { r: Math.hypot(dx, dy), a: Math.atan2(dy, dx) };
  };
  const slots = [
    { ...polar(155, 317), lx: 44, ly: -11 },
    { ...polar(266, 617), lx: 41, ly: -18 },
    { ...polar(155, 914), lx: 44, ly: -11 },
  ];
  const slotAt = (rel) => {
    if (rel <= -1) return { ...slots[0], a: slots[0].a + (rel + 1) * .72 };
    if (rel >= 1) return { ...slots[2], a: slots[2].a + (rel - 1) * .72 };
    const [from, to, t] = rel < 0 ? [slots[0], slots[1], rel + 1] : [slots[1], slots[2], rel];
    return { r: mix(from.r, to.r, t), a: mix(from.a, to.a, t), lx: mix(from.lx, to.lx, t), ly: mix(from.ly, to.ly, t) };
  };
  const renderLayering = (position) => {
    layerSteps.forEach(({ bg, copy, dot, step }, index) => {
      const rel = index - position;
      const near = clamp01(1 - Math.abs(rel));
      const slot = slotAt(rel);
      const x = center.x + slot.r * Math.cos(slot.a) - 14;
      const y = center.y + slot.r * Math.sin(slot.a) - 14;
      const tone = Math.round(mix(0x66, 0xff, near));
      const color = `rgb(${tone}, ${tone}, ${tone})`;
      const opacity = clamp01(2 - Math.abs(rel));
      if (index > 0) bg.style.opacity = clamp01(position - index + 1);
      copy.style.opacity = clamp01(1 - Math.abs(rel) * 2);
      dot.style.cssText = `--x:${x.toFixed(2)};--y:${y.toFixed(2)};background:${color};opacity:${opacity}`;
      step.style.cssText = `--x:${(x + slot.lx).toFixed(2)};--y:${(y + slot.ly).toFixed(2)};--size:${mix(26, 28, near).toFixed(2)};color:${color};opacity:${opacity}`;
    });
    // Figma 3번째 프레임의 표기: 08:00 PM이 현재 단계일 때 `STEP 01`
    sky.dataset.tone = position < .5 ? "light" : "dark"; // 아침 하늘만 밝다
    layerSteps[2].number.textContent = position > 1.5 ? "STEP 01" : "STEP 03";
  };

  const LAST = layerSteps.length - 1;
  const STEP_TIME = 1000;
  let step = 0;
  let position = 0;
  let tween = 0;
  const showStep = (next) => {
    if (next === step) return;
    step = next;
    cancelAnimationFrame(tween);
    const from = position;
    const began = performance.now();
    const tick = (now) => {
      const t = clamp01((now - began) / STEP_TIME);
      position = mix(from, step, ease(t));
      renderLayering(position);
      updateTone();
      if (t < 1) tween = requestAnimationFrame(tick);
    };
    tween = requestAnimationFrame(tick);
  };
  renderLayering(0);

  // 고정 구간: 단계마다 화면 높이 하나씩
  let pinTop = 0;
  const stepLength = () => innerHeight;
  const pinStart = () => layoutTop(layering) - pinTop;
  const isPinned = () => scrollY >= pinStart() - 2 && scrollY <= pinStart() + stepLength() * LAST + 2;
  const scrollToStep = (n) => scrollTo({ top: Math.round(pinStart() + stepLength() * n), behavior: "instant" });

  let lockedAt = -Infinity;
  let lastWheel = -Infinity;
  const lock = () => { lockedAt = performance.now(); };
  const isLocked = () => performance.now() - lockedAt < STEP_TIME;
  const move = (direction) => {
    const next = step + direction;
    if (next < 0 || next > LAST) return false;
    lock();
    showStep(next);
    scrollToStep(next);
    return true;
  };

  // 휠·트랙패드: 관성으로 이어지는 입력은 한 번으로 본다
  addEventListener("wheel", (event) => {
    if (event.ctrlKey || !event.deltaY) return;
    const now = performance.now();
    const continuing = now - lastWheel < 160 && now - lockedAt < STEP_TIME + 800;
    lastWheel = now;
    if (!isPinned()) return;
    if (isLocked() || continuing || move(Math.sign(event.deltaY))) event.preventDefault();
  }, { passive: false });

  // 터치
  let touchY = 0;
  let touchMoved = false;
  addEventListener("touchstart", (event) => { touchY = event.touches[0].clientY; touchMoved = false; }, { passive: true });
  addEventListener("touchmove", (event) => {
    if (event.touches.length > 1 || !isPinned()) return;
    const distance = touchY - event.touches[0].clientY;
    const direction = Math.sign(distance);
    const inside = step + direction >= 0 && step + direction <= LAST;
    if (!touchMoved && !isLocked() && Math.abs(distance) > 30) touchMoved = move(direction);
    if ((touchMoved || isLocked() || inside) && event.cancelable) event.preventDefault();
  }, { passive: false });

  // 마우스로 끌기: 위로 끌면 다음, 아래로 끌면 이전
  let dragY = null;
  stage.addEventListener("dragstart", (event) => event.preventDefault());
  stage.addEventListener("pointerdown", (event) => { if (event.pointerType === "mouse" && event.button === 0) dragY = event.clientY; });
  addEventListener("pointermove", (event) => {
    if (dragY === null || Math.abs(dragY - event.clientY) < 40) return;
    const direction = Math.sign(dragY - event.clientY);
    dragY = null;
    if (isLocked()) return;
    if (!isPinned()) scrollToStep(step);
    if (!move(direction)) scrollBy({ top: direction * innerHeight * .9, behavior: "smooth" });
  });
  addEventListener("pointerup", () => { dragY = null; });
  addEventListener("pointercancel", () => { dragY = null; });

  // 키보드
  addEventListener("keydown", (event) => {
    const down = event.key === "ArrowDown" || event.key === "PageDown" || (event.key === " " && !event.shiftKey);
    const up = event.key === "ArrowUp" || event.key === "PageUp" || (event.key === " " && event.shiftKey);
    if ((!down && !up) || event.ctrlKey || event.altKey || event.metaKey || !isPinned()) return;
    if (isLocked() || move(down ? 1 : -1)) event.preventDefault();
  });

  let pinned = null;
  let lastScroll = scrollY;
  const updateLayering = () => {
    const now = isPinned();
    if (now && pinned === false) {
      // 들어온 방향의 첫 단계에 정확히 멈춘다
      const entry = lastScroll < pinStart() ? 0 : LAST;
      lock();
      showStep(entry);
      scrollToStep(entry);
    } else if (now) {
      showStep(Math.max(0, Math.min(LAST, Math.round((scrollY - pinStart()) / stepLength()))));
    } else {
      showStep(scrollY < pinStart() ? 0 : LAST);
    }
    pinned = now;
    lastScroll = scrollY;
  };

  // 7·8. 메인 페이지와 동일
  [
    [".lifestyle__heading", "text"],
    [".lifestyle__row--atelier", "slide-left"],
    [".lifestyle__row--gift", "slide-right"],
    [".lifestyle__row--guasha", "slide-left"],
    [".site-footer__poem", "fade"],
    [".site-footer__panel", "fade", 250, 250],
    [".site-footer__wordmark", "fade", 1000],
    [".site-footer__est", "fade", 1200],
    [".site-footer__info", "fade-up"],
  ].forEach(([selector, type, delay = 0, gap = 0]) => {
    $$(selector).forEach((element, index) => {
      element.dataset.reveal = type;
      element.style.setProperty("--reveal-delay", `${delay + index * gap}ms`);
      toggle(element, "is-revealed", .88);
    });
  });
  const lifestyleStage = $(".lifestyle__stage");
  let expanded = 0;
  watch(lifestyleStage, 1, () => {}, () => { expanded = 0; });

  measure = () => {
    const unit = $(".page").clientWidth / 1920;
    const height = 1074 * unit;
    layering.style.setProperty("--cover", Math.max(1, innerHeight / height).toFixed(4));
    layering.style.setProperty("--pin-length", `${stepLength() * LAST}px`);
    // 화면이 프레임보다 낮으면 위쪽 여백만큼만 올려서 고정한다
    pinTop = Math.min(0, Math.max(innerHeight - height, -60 * unit));
    layering.style.setProperty("--pin-top", `${pinTop}px`);
  };

  updateMotion = () => {
    updateLayering();
    updateWatched();
    updateSpecs();
    // 한 번 펼쳐지면 섹션을 벗어날 때까지 펼쳐진 채로 둔다
    expanded = Math.max(expanded, clamp01((innerHeight - layoutTop(lifestyleStage) + scrollY) / (innerHeight * .85)));
    lifestyleStage.style.setProperty("--expand-shrink", (1 - expanded).toFixed(3));
  };
}

let frame = 0;
const update = () => {
  frame = 0;
  updateMotion();
  updateTone();
};
const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", () => { measure(); schedule(); });
measure();
update();
