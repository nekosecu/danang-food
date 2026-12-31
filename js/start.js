/* Firefox на Android после перерыва открывает память браузера до 10 секунд (bugzilla.mozilla.org/show_bug.cgi?id=1952109) и всё это время не рисует.
   Поэтому там сначала первый кадр, а потом приложение: оно сразу обращается к памяти. */
const painted = new Promise(done => {
  if (document.hidden || !navigator.userAgent.includes('Firefox/')) return done();      // скрытую страницу браузер не рисует
  new PerformanceObserver(done).observe({type: 'paint', buffered: true});
  setTimeout(done, 1000);
});
painted.then(() => import('./main.js'));
