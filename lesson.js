// A small, offline class with a shared answer history for three subjects.
(() => {
  const lesson = document.querySelector('#lesson');
  const options = lesson.querySelector('.choices');
  const choices = options.children;
  const question = lesson.querySelector('.question');
  const report = lesson.querySelector('.report');
  const submit = lesson.querySelector('.submit-answer');
  const hint = lesson.querySelector('.hint');
  const seeDiagram = lesson.querySelector('.see-diagram');
  const feedback = lesson.querySelector('.feedback');
  const ask = lesson.querySelector('.ask');
  const expression = lesson.querySelector('.expression');
  const formula = expression.querySelector('math');
  const local = (zh, en) => root.lang === 'en' ? en : zh;
  const number = value => String(value).replace('-', '−');
  const samples = [-3, -2, -1, 0, 1, 2, 3, 4];
  // Keep an undefined value distinct from a zero of the numerator.
  const valueAt = x => x === 1 ? null : (x * x - x - 6) / (x - 1);
  const satisfies = y => y !== null && y <= 0;
  const evaluation = x => 'f(' + number(x) + ')' + (x === 1
    ? local(' 无定义', ' is undefined') : ' = ' + number(valueAt(x)));
  const fruit = [['苹果', 'Apple'], ['香蕉', 'Banana'], ['橙子', 'Orange'], ['葡萄', 'Grapes']];
  const problems = [
    {
      subject: ['数学', 'Maths'],
      ask: ['下列哪些数能让不等式成立？', 'Which values of x satisfy the inequality?'],
      show: ['(x² − x − 6) / (x − 1) ≤ 0'],
      start: ['点击数轴上的数字，可以多选。', 'Select all the values that work.'],
      values: samples,
      label: number,
      answer: samples.filter(x => satisfies(valueAt(x))),
      hint: ['把分子拆成 (x + 2)(x − 3)。别忘了，分母不能为 0。',
        'Factor the numerator as (x + 2)(x − 3). The denominator cannot be zero.'],
      why: ['x ≤ −2 或 1 < x ≤ 3。x = 1 时分母为 0，不能选。',
        'The solution is x ≤ −2 or 1 < x ≤ 3. At x = 1 the denominator is zero.'],
      formula
    },
    {
      subject: ['英语', 'English'],
      ask: ['哪些单词能填进空格？', 'Which words fit the blank?'],
      show: ['I ate ', 'an', ' ___.'],
      start: ['读一读每个单词。点选能填进去的，可以多选。', 'Say each word aloud. Select every one that fits.'],
      values: ['apple', 'banana', 'orange', 'grape'],
      label: word => word,
      english: true,
      answer: ['apple', 'orange'],
      hint: ['an 用在元音音素开头的词前面，比如 an egg。', 'Use “an” before a word that starts with a vowel sound, like “an egg”.'],
      why: ['apple 和 orange 以元音开头，前面用 an；banana 和 grape 前面用 a。', 'Apple and orange start with a vowel sound, so they take “an”. Banana and grape take “a”.']
    },
    {
      subject: ['编程', 'Coding'],
      ask: ['这行 Python 代码会取出哪些水果？', 'Which fruits does this Python slice pick?'],
      show: ['fruits', '[1:3]', ''],
      start: ['水果从 0 开始编号。点选水果，可以多选。', 'Indexes start at 0. Select all matching fruits.'],
      values: fruit.map((_, i) => i),
      label: i => local(...fruit[i]),
      code: true,
      answer: [1, 2],
      hint: ['从编号 1 开始，遇到 3 就停下，不拿 3。', 'Start at 1 and stop just before 3.'],
      why: ['取编号 1 和 2。右边界 3 不算在内。', 'Take 1 and 2. The stop index, 3, is excluded.']
    }
  ];
  const attempts = [];
  let step = 0;
  let response = '';
  const selected = () => problems[step].values.filter((_, i) => choices[i].getAttribute('aria-pressed') === 'true');
  const named = (problem, values) => values.map(problem.label).join(local('、', ', '));
  // English words keep lang="en" on a Chinese page, so they are read out in English.
  const markEnglish = (element, english) => {
    if (english) element.lang = 'en';
    else element.removeAttribute('lang');
  };

  function notes() {
    const rows = report.querySelector('ol');
    rows.replaceChildren();
    const lines = [local('# 海边小课堂 · 三门课', '# Seaside class · Three subjects'), ''];
    problems.forEach((problem, i) => {
      const shown = problem.show.join('');
      const final = attempts[i].at(-1);
      const revised = attempts[i].length > 1;
      const row = document.createElement('li');
      const label = document.createElement('code');
      label.textContent = shown;
      const result = document.createElement('span');
      result.textContent = named(problem, final);
      const status = document.createElement('small');
      status.textContent = revised ? local('已订正', 'Revised') : local('一次答对', 'First try');
      row.append(label, result, status);
      if (revised) {
        const original = document.createElement('span');
        original.className = 'attempt';
        original.textContent = local('初答　', 'First answer  ') + named(problem, attempts[i][0]);
        row.append(original);
      }
      for (const part of [label, result]) markEnglish(part, problem.english);
      rows.append(row);
      lines.push('## ' + local(...problem.subject) + ' · ' + shown, '');
      if (problem.code) lines.push('`fruits = ' + JSON.stringify(fruit.map(name => local(...name))) + '`', '');
      attempts[i].forEach((values, n) => {
        lines.push((n ? local('- 订正', '- Revision') : local('- 初答', '- First answer')) + '  ' + named(problem, values));
      });
      lines.push('', local(...problem.why), '');
    });
    report.querySelector('a').href = 'data:text/markdown;charset=utf-8,' + encodeURIComponent(lines.join('\n'));
  }

  // The postcard quotes the finished answers.
  window.classResults = () => problems.map((problem, i) => {
    const history = attempts[i] ?? [];
    const right = history.at(-1)?.join() === problem.answer.join();
    return {
      subject: local(...problem.subject),
      shown: problem.show.join(''),
      answer: right ? named(problem, problem.answer) : '',
      first: right && history.length === 1,
      status: history.length > 1 ? local('已订正', 'Revised') : local('一次答对', 'First try')
    };
  });

  // Rebuild controls only on a page turn. Hints and language changes keep focus and selections.
  function buildChoices() {
    const problem = problems[step];
    options.classList.toggle('numbers', Boolean(problem.formula));
    options.classList.toggle('fruit', !problem.formula);
    options.replaceChildren(...problem.values.map((value, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      if (problem.code) {
        const index = document.createElement('b');
        index.textContent = value;
        button.append(index);
      }
      const label = document.createElement('span');
      markEnglish(label, problem.english);
      button.append(label);
      button.addEventListener('click', () => {
        const picked = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(picked));
        const tones = problem.formula ? [60, 62, 64, 65, 67, 69, 71, 72] : [69, 74, 76, 81];
        score.play([(picked ? 0 : -12) + tones[i]]);
        if (response === 'empty' || response === 'wrong') {
          response = response === 'wrong' ? 'hint' : '';
          render(true);
        }
      });
      return button;
    }));
  }

  // `animate` is true only for the learner's own actions, never for a language change.
  function render(animate) {
    const done = step === problems.length;
    const correct = response === 'correct';
    question.hidden = done;
    report.hidden = !done;
    if (done) {
      lesson.querySelector('.round').textContent = '';
      return notes();
    }
    const problem = problems[step];
    lesson.querySelector('.round').textContent = local(...problem.subject) + ' · ' + (step + 1) + ' / ' + problems.length;
    ask.textContent = local(...problem.ask);
    if (problem.formula) {
      expression.replaceChildren(problem.formula);
    } else {
      const term = document.createElement('span');
      term.textContent = problem.show[1];
      expression.replaceChildren(problem.show[0], term, problem.show[2]);
    }
    expression.classList.toggle('prose', Boolean(problem.english));
    markEnglish(expression, problem.english);
    problem.values.forEach((value, i) => {
      choices[i].querySelector('span').textContent = problem.label(value);
      choices[i].disabled = correct;
    });
    feedback.dataset.response = response;
    const message = {
      '': local(...problem.start),
      hint: local(...problem.hint),
      empty: local('先选一个试试。', 'Pick one to get started.'),
      wrong: local('再试试。', 'Try again. ') + local(...problem.hint),
      correct: local('答对了！', 'Correct! ') + local(...problem.why)
    }[response];
    // A new line of feedback is written in, not swapped.
    if (animate === true && message !== feedback.textContent && !still.matches) {
      feedback.animate({opacity: [0, 1], translate: ['0 4px', '0 0']},
        {duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)'});
    }
    feedback.textContent = message;
    hint.hidden = correct;
    seeDiagram.hidden = !problem.formula;
    submit.textContent = !correct ? local('核对答案', 'Check answer')
      : step + 1 === problems.length ? local('查看笔记', 'View notes') : local('下一题', 'Next question');
  }

  function turnPage() {
    response = '';
    if (step < problems.length) buildChoices();
    render();
    const summary = !report.hidden;
    (summary ? report.querySelector('h3') : expression).focus({preventScroll: true});
    const sheet = lesson.querySelector('.exercise');
    const fits = sheet.offsetHeight < innerHeight - header.offsetHeight - 32;
    sheet.scrollIntoView({block: fits ? 'nearest' : 'start'});
    score.play([74, 81], .085, .36);
    if (still.matches) return;
    (summary ? report : question).animate([
      {opacity: .2, transform: 'perspective(820px) rotateY(-14deg) translateX(20px)'},
      {opacity: 1, transform: 'none'}
    ], {duration: 420, easing: 'cubic-bezier(.15,.7,.28,1)'});
  }

  function react() {
    if (still.matches) return;
    const picked = [...options.querySelectorAll('[aria-pressed="true"]')];
    if (response === 'correct') {
      picked.forEach((choice, i) => choice.animate([
        {translate: '0 0', easing: 'cubic-bezier(.2,.8,.4,1)'},
        {translate: '0 -8px', offset: .4, easing: 'cubic-bezier(.5,0,.75,.4)'},
        {translate: '0 0'}
      ], {duration: 440, delay: i * 70}));
    } else if (response === 'wrong' || response === 'empty') {
      for (const target of response === 'empty' ? [options] : picked) {
        target.animate({translate: ['0', '-5px', '4px', '-2px', '0']}, {duration: 380, easing: 'ease-out'});
      }
    }
  }

  hint.addEventListener('click', () => {
    response = 'hint';
    render(true);
    score.play([76, 81]);
  });
  submit.addEventListener('click', () => {
    if (response === 'correct') {
      step++;
      return turnPage();
    }
    const answer = selected();
    if (!answer.length) {
      response = 'empty';
    } else {
      const right = answer.join() === problems[step].answer.join();
      const history = attempts[step] ??= [];
      if (history.at(-1)?.join() !== answer.join()) history.push(answer);
      response = right ? 'correct' : 'wrong';
      score.play(right ? [74, 78, 81, 86] : [71, 69], .083);
    }
    render(true);
    react();
  });
  lesson.querySelector('.retry').addEventListener('click', () => {
    attempts.length = 0;
    step = 0;
    turnPage();
  });

  const board = document.querySelector('#diagram');
  const figure = board.querySelector('.figure');
  const dots = [...board.querySelectorAll('.board-dots button')];
  const back = board.querySelector('.board-back');
  const forward = board.querySelector('.board-next');
  const caption = board.querySelector('.board-caption');
  const slider = board.querySelector('#probe-x');
  const probe = board.querySelector('.probe');
  const reading = board.querySelector('output');
  const signs = board.querySelector('.signs');
  const results = board.querySelector('.results');
  const ruler = board.querySelector('.ruler');
  const steps = [
    {
      title: ['找分界点', 'Find the boundaries'],
      text: ['先把分子分解因式。图像在 −2 和 3 处穿过横轴，在 1 处断开，因为分母不能为 0。',
        'Factor the numerator. The curve crosses the x-axis at −2 and 3. At 1 the denominator is zero, so the graph breaks.']
    },
    {
      title: ['判断正负', 'Check the signs'],
      text: ['三个分界点把数轴分成四段。每段内符号不变，只要试一个数。负号有奇数个就得负，偶数个就得正。',
        'Signs stay fixed in each interval. Test one value per interval. An odd number of minus signs gives a negative result.']
    },
    {
      title: ['读出区间', 'Read the intervals'],
      text: ['取横轴上和横轴下方的部分。−2 和 3 可以取，用实心点。1 不能取，用空心点。',
        'Keep the curve on or below the x-axis. Filled dots include −2 and 3, where the value is zero. The open dot excludes 1.']
    },
    {
      title: ['代入验证', 'Check the values'],
      text: ['代入 −3 和 2，结果小于 0。代入 −2 和 3，结果等于 0。这四个数都要选。',
        'The values −3 and 2 give negative results. The values −2 and 3 give zero. All four satisfy the inequality.']
    }
  ];

  // Draw the two branches separately. The pole must never be joined by a line.
  const plotX = x => 215 + 50 * x;
  const plotY = y => 160 - 20 * y;
  function drawCurve() {
    let path = '';
    let drawing = false;
    for (let px = plotX(-4); px <= plotX(5); px++) {
      const y = valueAt((px - plotX(0)) / 50);
      if (y === null || Math.abs(y) > 7) {
        drawing = false;
        continue;
      }
      path += (drawing ? 'L' : 'M') + px + ' ' + plotY(y).toFixed(2);
      drawing = true;
    }
    board.querySelector('#function-curve').setAttribute('d', path);
  }

  // The slider, sign chart and final checks all inspect the same x.
  for (const x of samples) {
    const tick = document.createElement('span');
    tick.textContent = number(x);
    ruler.append(tick);
    const button = document.createElement('button');
    button.type = 'button';
    button.classList.toggle('valid', satisfies(valueAt(x)));
    button.addEventListener('click', () => {
      slider.value = x;
      inspectValue();
      if (figure.scrollTop > 0) figure.scrollTo({top: 0, behavior: still.matches ? 'auto' : 'smooth'});
    });
    results.append(button);
  }

  function inspectValue() {
    const x = slider.valueAsNumber;
    const y = valueAt(x);
    const signed = n => n < 0 ? '(' + number(n) + ')' : number(n);
    reading.textContent = evaluation(x);
    slider.setAttribute('aria-valuetext', reading.textContent);
    figure.classList.toggle('at-pole', y === null);
    figure.classList.toggle('in-solution', satisfies(y));
    probe.setAttribute('transform', 'translate(' + plotX(x) + ' 0)');
    if (y !== null) {
      probe.querySelector('.guide').setAttribute('d', 'M0 ' + plotY(y) + 'V311');
      for (const dot of probe.querySelectorAll('circle')) dot.setAttribute('cy', plotY(y));
    }

    // Each boundary has its own column between adjacent open intervals.
    const column = [-2, 1, 3].reduce((col, boundary) => col + (x > boundary ? 2 : x === boundary ? 1 : 0), 1);
    for (const row of signs.rows) {
      for (const cell of row.cells) cell.classList.toggle('current', cell.cellIndex === column);
    }
    board.querySelector('.substitution').textContent = y === null
      ? local('分母为 0，分式无定义。', 'Division by zero is undefined.')
      : signed(x + 2) + ' × ' + signed(x - 3) + ' ÷ ' + signed(x - 1) + ' = ' + number(y);
    samples.forEach((sample, i) => {
      const button = results.children[i];
      button.setAttribute('aria-pressed', String(x === sample));
      ruler.children[i].classList.toggle('current', x === sample);
    });
  }
  slider.addEventListener('input', inspectValue);
  drawCurve();
  let stage = 0;
  let leaving = [];

  function turnTo(next, {draw = next > stage, quiet = false} = {}) {
    const ahead = next >= stage;
    // Move off the pole to demonstrate a nonzero product on the sign chart.
    if (stage === 0 && next === 1 && slider.valueAsNumber === 1) slider.value = 2;
    stage = next;
    figure.dataset.stage = stage + 1;
    figure.dataset.draw = draw ? stage + 1 : '';
    for (const part of figure.querySelectorAll('[data-steps]')) {
      part.hidden = !part.dataset.steps.includes(String(stage + 1));
    }
    samples.forEach((x, i) => { results.children[i].textContent = evaluation(x); });
    inspectValue();
    dots.forEach((dot, i) => {
      dot.classList.toggle('seen', i < stage);
      if (i === stage) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    board.querySelector('.board-count').textContent = (stage + 1) + ' / ' + steps.length;
    const stranded = stage === 0 && document.activeElement === back;
    back.disabled = stage === 0;
    if (stranded) forward.focus();
    forward.textContent = stage === steps.length - 1 ? local('看完了', 'Done') : local('下一步', 'Next');
    const title = document.createElement('b');
    title.textContent = local(...steps[stage].title);
    const text = local(...steps[stage].text);
    if (!quiet && !still.matches && title.textContent + text !== caption.textContent) {
      caption.animate({opacity: [0, 1], translate: ['0 4px', '0 0']},
        {duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)'});
    }
    // One line of words, so the title runs straight into the sentence.
    const line = document.createElement('span');
    line.append(title, text);
    caption.replaceChildren(line);
    if (quiet) return;
    // On short phones show the new calculation and keep the slider within reach.
    figure.scrollTop = stage ? figure.scrollHeight - figure.clientHeight : 0;
    score.play([ahead ? 81 : 76], .06, .19);
  }

  function closeBoard() {
    if (!board.open || leaving.length) return;
    score.play([81, 74], .065, .12);
    if (still.matches) return board.close();
    const timing = {duration: 220, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards'};
    leaving = [
      board.animate({opacity: [1, 0], translate: ['0 0', '0 12px']}, timing),
      board.animate({opacity: [1, 0]}, {...timing, pseudoElement: '::backdrop'})
    ];
    Promise.all(leaving.map(animation => animation.finished)).then(() => board.close(), () => {});
  }

  seeDiagram.addEventListener('click', () => {
    slider.value = 1;
    turnTo(0, {draw: true, quiet: true});
    board.showModal();
    figure.scrollTop = 0;
    score.play([74, 81], .065, .15);
  });
  forward.addEventListener('click', () => stage === steps.length - 1 ? closeBoard() : turnTo(stage + 1));
  back.addEventListener('click', () => turnTo(stage - 1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => turnTo(i)));
  board.querySelector('.close').addEventListener('click', closeBoard);
  board.addEventListener('click', event => {
    if (event.target === board) closeBoard();
  });
  board.addEventListener('cancel', event => {
    event.preventDefault();
    closeBoard();
  });
  board.addEventListener('close', () => {
    for (const animation of leaving) animation.cancel();
    leaving = [];
  });
  board.addEventListener('keydown', event => {
    if (event.target === slider) return;
    const move = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    const next = stage + (move ?? 0);
    if (!move || event.altKey || event.ctrlKey || event.metaKey || next < 0 || next >= steps.length) return;
    event.preventDefault();
    turnTo(next);
  });

  buildChoices();
  render();
  turnTo(0, {draw: false, quiet: true});
  document.addEventListener('portfolio-language', () => {
    render();
    turnTo(stage, {draw: false, quiet: true});
  });
  document.querySelector('nav a[href="#lesson"]').hidden = false;
  lesson.hidden = false;
})();
