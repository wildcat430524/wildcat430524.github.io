// A small, offline version of the slicing exercise in the Workbench screenshot.
(() => {
  const lesson = document.querySelector('#lesson');
  const choices = [...lesson.querySelectorAll('.fruit button')];
  const question = lesson.querySelector('.question');
  const report = lesson.querySelector('.report');
  const submit = lesson.querySelector('.submit-answer');
  const hint = lesson.querySelector('.hint');
  const feedback = lesson.querySelector('.feedback');
  const slice = lesson.querySelector('.slice');
  const problems = [
    {
      range: [1, 3],
      hint: ['从编号 1 开始，遇到 3 就停下，不拿 3。', 'Start at 1 and stop just before 3.'],
      why: ['取编号 1 和 2。右边界 3 不算在内。', 'Take 1 and 2. The stop index, 3, is excluded.']
    },
    {
      range: [undefined, 2],
      hint: ['左边留空，就从第一个水果开始。别忘了编号从 0 开始。', 'A blank start means the first fruit, at index 0.'],
      why: ['从开头取到 2 之前，得到编号 0 和 1。', 'Start at the beginning and stop before 2. That leaves 0 and 1.']
    },
    {
      range: [-2, undefined],
      hint: ['−2 指倒数第二个水果。右边留空，就一直取到末尾。', 'Start at the second fruit from the end. A blank stop takes you to the end.'],
      why: ['从倒数第二个取到末尾，得到编号 2 和 3。', 'From the second-to-last fruit through the end, you get 2 and 3.']
    }
  ];
  const indexes = choices.map((_, i) => i);
  const attempts = [];
  let step = 0;
  let response = '';
  const local = (zh, en) => root.lang === 'en' ? en : zh;
  const expression = problem => '[' + problem.range.join(':') + ']';
  const selected = () => indexes.filter(i => choices[i].getAttribute('aria-pressed') === 'true');
  const list = values => values.map(i => choices[i].querySelector('span').textContent).join(local('、', ', '));

  function notes() {
    const rows = report.querySelector('ol');
    rows.replaceChildren();
    const lines = [local('# 海边小课堂 · Python 切片', '# Seaside class · Python slices'), '',
      'fruits = ' + JSON.stringify(choices.map(choice => choice.querySelector('span').textContent)), ''];
    problems.forEach((problem, i) => {
      const code = 'fruits' + expression(problem);
      const final = attempts[i].at(-1);
      const revised = attempts[i].length > 1;
      const row = document.createElement('li');
      const label = document.createElement('code');
      label.textContent = code;
      const result = document.createElement('span');
      result.textContent = list(final);
      const status = document.createElement('small');
      status.textContent = revised ? local('已订正', 'Revised') : local('一次答对', 'First try');
      row.append(label, result, status);
      if (revised) {
        const original = document.createElement('span');
        original.className = 'attempt';
        original.textContent = local('初答　', 'First answer  ') + list(attempts[i][0]);
        row.append(original);
      }
      rows.append(row);
      lines.push('## ' + code, '');
      attempts[i].forEach((values, n) => {
        lines.push((n ? local('- 订正', '- Revision') : local('- 初答', '- First answer')) + '  ' + list(values));
      });
      lines.push('', local(...problem.why), '');
    });
    report.querySelector('a').href = 'data:text/markdown;charset=utf-8,' + encodeURIComponent(lines.join('\n'));
  }

  function render() {
    const done = step === problems.length;
    const correct = response === 'correct';
    lesson.querySelector('.round').textContent = done ? '' : (step + 1) + ' / ' + problems.length;
    question.hidden = done;
    report.hidden = !done;
    if (done) return notes();
    const problem = problems[step];
    slice.querySelector('span').textContent = expression(problem);
    feedback.dataset.response = response;
    feedback.textContent = {
      '': local('水果从 0 开始编号。点选水果，可以多选。', 'Indexes start at 0. Select all matching fruits.'),
      hint: local(...problem.hint),
      empty: local('先选一个水果试试。', 'Pick a fruit to get started.'),
      wrong: local('再试试。', 'Try again. ') + local(...problem.hint),
      correct: local('答对了！', 'Correct! ') + local(...problem.why)
    }[response];
    hint.hidden = correct;
    for (const choice of choices) choice.disabled = correct;
    submit.textContent = !correct ? local('核对答案', 'Check answer')
      : step + 1 === problems.length ? local('查看笔记', 'View notes') : local('下一题', 'Next question');
  }

  function turnPage() {
    response = '';
    for (const choice of choices) choice.setAttribute('aria-pressed', 'false');
    render();
    const summary = !report.hidden;
    (summary ? report.querySelector('h3') : slice).focus({preventScroll: true});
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

  choices.forEach((choice, i) => {
    choice.addEventListener('click', () => {
      const picked = choice.getAttribute('aria-pressed') !== 'true';
      choice.setAttribute('aria-pressed', String(picked));
      score.play([(picked ? 0 : -12) + [69, 74, 76, 81][i]]);
      if (response === 'empty' || response === 'wrong') {
        response = response === 'wrong' ? 'hint' : '';
        render();
      }
    });
  });
  hint.addEventListener('click', () => {
    response = 'hint';
    render();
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
      // These ranges have the same start/stop semantics in Python and JS.
      const expected = indexes.slice(...problems[step].range);
      const right = answer.length === expected.length && answer.every((v, i) => v === expected[i]);
      const history = attempts[step] ??= [];
      if (history.at(-1)?.join() !== answer.join()) history.push(answer);
      response = right ? 'correct' : 'wrong';
      score.play(right ? [74, 78, 81, 86] : [71, 69], .083);
    }
    render();
  });
  lesson.querySelector('.retry').addEventListener('click', () => {
    attempts.length = 0;
    step = 0;
    turnPage();
  });
  render();
  document.addEventListener('portfolio-language', render);
  document.querySelector('nav a[href="#lesson"]').hidden = false;
  lesson.hidden = false;
})();
