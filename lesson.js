// A small, offline class: one question each in maths, English and Python,
// all answered with the same four fruit. Once the maths question is right,
// it opens a diagram that draws the working in three steps.
(() => {
  const lesson = document.querySelector('#lesson');
  const choices = [...lesson.querySelectorAll('.fruit button')];
  const question = lesson.querySelector('.question');
  const report = lesson.querySelector('.report');
  const submit = lesson.querySelector('.submit-answer');
  const hint = lesson.querySelector('.hint');
  const seeDiagram = lesson.querySelector('.see-diagram');
  const feedback = lesson.querySelector('.feedback');
  const ask = lesson.querySelector('.ask');
  const expression = lesson.querySelector('.expression');
  const fruit = [['苹果', 'Apple'], ['香蕉', 'Banana'], ['橙子', 'Orange'], ['葡萄', 'Grapes']];
  // `show` is the line on the page; its middle part is the one in colour.
  const problems = [
    {
      subject: ['数学', 'Maths'],
      ask: ['左上角的数字就是 x。哪些水果能让等式成立？', 'The number in the corner is x. Which fruits make the equation true?'],
      show: ['', 'x² = 3x', ''],
      start: ['把 0、1、2、3 代进去试试。点选水果，可以多选。', 'Try 0, 1, 2 and 3. Select every fruit that works.'],
      labels: fruit,
      tags: true,
      answer: [0, 3],
      hint: ['逐个代入，比较两边的值。0 也别漏掉。', 'Compare both sides for each value, and don’t skip 0.'],
      why: ['x = 0 时两边都是 0，x = 3 时两边都是 9。', 'At x = 0 both sides are 0, and at x = 3 both are 9.'],
      diagram: true
    },
    {
      subject: ['英语', 'English'],
      ask: ['哪些单词能填进空格？', 'Which words fit the blank?'],
      show: ['I ate ', 'an', ' ___.'],
      start: ['读一读每个单词。点选能填进去的，可以多选。', 'Say each word aloud. Select every one that fits.'],
      labels: [['apple', 'apple'], ['banana', 'banana'], ['orange', 'orange'], ['grape', 'grape']],
      english: true,
      answer: [0, 2],
      hint: ['an 用在元音音素开头的词前面，比如 an egg。', 'Use “an” before a word that starts with a vowel sound, like “an egg”.'],
      why: ['apple 和 orange 以元音开头，前面用 an；banana 和 grape 前面用 a。', 'Apple and orange start with a vowel sound, so they take “an”. Banana and grape take “a”.']
    },
    {
      subject: ['编程', 'Coding'],
      ask: ['这行 Python 代码会取出哪些水果？', 'Which fruits does this Python slice pick?'],
      show: ['fruits', '[1:3]', ''],
      start: ['水果从 0 开始编号。点选水果，可以多选。', 'Indexes start at 0. Select all matching fruits.'],
      labels: fruit,
      tags: true,
      code: true,
      answer: [1, 2],
      hint: ['从编号 1 开始，遇到 3 就停下，不拿 3。', 'Start at 1 and stop just before 3.'],
      why: ['取编号 1 和 2。右边界 3 不算在内。', 'Take 1 and 2. The stop index, 3, is excluded.']
    }
  ];
  const indexes = choices.map((_, i) => i);
  const attempts = [];
  let step = 0;
  let response = '';
  const local = (zh, en) => root.lang === 'en' ? en : zh;
  const selected = () => indexes.filter(i => choices[i].getAttribute('aria-pressed') === 'true');
  const named = (problem, values) => values.map(i => local(...problem.labels[i])).join(local('、', ', '));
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
    const term = document.createElement('span');
    term.textContent = problem.show[1];
    expression.replaceChildren(problem.show[0], term, problem.show[2]);
    expression.classList.toggle('prose', Boolean(problem.english));
    markEnglish(expression, problem.english);
    choices.forEach((choice, i) => {
      const name = choice.querySelector('span');
      name.textContent = local(...problem.labels[i]);
      markEnglish(name, problem.english);
      choice.querySelector('b').hidden = !problem.tags;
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
    seeDiagram.hidden = !(correct && problem.diagram);
    for (const choice of choices) choice.disabled = correct;
    submit.textContent = !correct ? local('核对答案', 'Check answer')
      : step + 1 === problems.length ? local('查看笔记', 'View notes') : local('下一题', 'Next question');
  }

  function turnPage() {
    response = '';
    for (const choice of choices) choice.setAttribute('aria-pressed', 'false');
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

  // The fruit answer back: a wrong pick shakes its head, an empty check nudges
  // the whole row, and a right answer hops, one fruit after another.
  function react() {
    if (still.matches) return;
    const picked = choices.filter(choice => choice.getAttribute('aria-pressed') === 'true');
    if (response === 'correct') {
      picked.forEach((choice, i) => choice.animate([
        {translate: '0 0', easing: 'cubic-bezier(.2,.8,.4,1)'},
        {translate: '0 -8px', offset: .4, easing: 'cubic-bezier(.5,0,.75,.4)'},
        {translate: '0 0'}
      ], {duration: 440, delay: i * 70}));
    } else if (response === 'wrong' || response === 'empty') {
      for (const target of response === 'empty' ? [choices[0].parentElement] : picked) {
        target.animate({translate: ['0', '-5px', '4px', '-2px', '0']}, {duration: 380, easing: 'ease-out'});
      }
    }
  }

  choices.forEach((choice, i) => {
    choice.addEventListener('click', () => {
      const picked = choice.getAttribute('aria-pressed') !== 'true';
      choice.setAttribute('aria-pressed', String(picked));
      score.play([(picked ? 0 : -12) + [69, 74, 76, 81][i]]);
      if (response === 'empty' || response === 'wrong') {
        response = response === 'wrong' ? 'hint' : '';
        render(true);
      }
    });
  });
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

  // The diagram is one drawing that builds up over three steps. A step drawn
  // for the first time is drawn in; stepping back shows it finished.
  const board = document.querySelector('#diagram');
  const figure = board.querySelector('.figure');
  const dots = [...board.querySelectorAll('.board-dots button')];
  const back = board.querySelector('.board-back');
  const forward = board.querySelector('.board-next');
  const caption = board.querySelector('.board-caption');
  const steps = [
    {
      title: ['画出两边', 'Draw both sides'],
      text: ['左边 x² 是一条抛物线，右边 3x 是一条直线。四个水果站在 x = 0、1、2、3 的位置。',
        'x² on the left is a parabola and 3x on the right is a straight line. The four fruits stand at x = 0, 1, 2 and 3.']
    },
    {
      title: ['找交点', 'Find where they meet'],
      text: ['从每个水果往上看：在 0 和 3，两条线交在一起；在 1 和 2，直线比抛物线高出 2。',
        'Look up from each fruit: at 0 and 3 the two lines meet, and at 1 and 2 the line is 2 higher than the parabola.']
    },
    {
      title: ['数方格', 'Count the squares'],
      text: ['x² 是 x 行 x 列，3x 是 x 行 3 列，只有 x = 0 和 x = 3 时一样多。所以答案是苹果和葡萄。',
        'x² is x rows of x and 3x is x rows of 3. They match only at x = 0 and x = 3, so the answer is the apple and the grapes.']
    }
  ];
  let stage = 0;
  let leaving = [];

  function turnTo(next, {draw = next > stage, quiet = false} = {}) {
    const ahead = next >= stage;
    stage = next;
    figure.dataset.stage = stage + 1;
    figure.dataset.draw = draw ? stage + 1 : '';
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
    // On phones the two drawings stack, so bring the one being drawn into view.
    board.querySelector(stage === 2 ? '.cells' : '.plot')
      .scrollIntoView({block: 'nearest', behavior: still.matches ? 'auto' : 'smooth'});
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
    const move = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    const next = stage + (move ?? 0);
    if (!move || event.altKey || event.ctrlKey || event.metaKey || next < 0 || next >= steps.length) return;
    event.preventDefault();
    turnTo(next);
  });

  render();
  turnTo(0, {draw: false, quiet: true});
  document.addEventListener('portfolio-language', () => {
    render();
    turnTo(stage, {draw: false, quiet: true});
  });
  document.querySelector('nav a[href="#lesson"]').hidden = false;
  lesson.hidden = false;
})();
