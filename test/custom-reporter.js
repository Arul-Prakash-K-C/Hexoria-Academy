class MyReporter {
  onBegin(config, suite) {
    this.suite = suite;
  }

  onTestEnd(test, result) {
    const data = {
      title: test.title,
      status: result.status,
      duration: result.duration
    };
    console.log('$$RESULT$$' + JSON.stringify(data));
  }

  onEnd(result) {
    console.log('$$END$$' + JSON.stringify({ status: result.status }));
  }
}

module.exports = MyReporter;
