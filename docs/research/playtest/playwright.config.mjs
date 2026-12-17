export default {
  testDir: '.',
  timeout: 1800000,
  retries: 0,
  workers: 1,
  reporter: 'list',
  expect: { timeout: 20000 },
  use: {
    actionTimeout: 20000,
    screenshot: 'only-on-failure',
    baseURL: 'https://pitch-to-glory.pages.dev',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 PTG-playtest',
  },
};
