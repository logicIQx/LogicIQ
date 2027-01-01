import { getBackendUrl } from './backendUrl';

describe('getBackendUrl', () => {
  const original = process.env.REACT_APP_BACKEND_URL;

  afterEach(() => {
    process.env.REACT_APP_BACKEND_URL = original;
  });

  test('falls back to local API when env is unset', () => {
    delete process.env.REACT_APP_BACKEND_URL;
    expect(getBackendUrl()).toBe('http://localhost:8000');
  });

  test('strips a trailing slash from the configured URL', () => {
    process.env.REACT_APP_BACKEND_URL = 'http://localhost:8000/';
    expect(getBackendUrl()).toBe('http://localhost:8000');
  });
});
