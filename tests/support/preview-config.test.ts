import { getPreviewConfigFromSearch } from '../../src/store/preview/config';

test('parses locale and route preview params from URL search', () => {
  const preview = getPreviewConfigFromSearch(
    '?preview=1&locale=en-US&route=%2Freport&homeState=unreported'
  );

  expect(preview).toEqual({
    enabled: true,
    locale: 'en-US',
    route: '/report'
  });
});

test('ignores unsupported preview params', () => {
  const preview = getPreviewConfigFromSearch(
    '?preview=1&locale=en-GB&homeState=unknown'
  );

  expect(preview).toEqual({
    enabled: true,
    locale: null,
    route: null
  });
});

test('rejects protocol-relative and external-looking preview routes', () => {
  expect(
    getPreviewConfigFromSearch('?preview=1&route=%2F%2Fevil.example%2Fpath')
      .route
  ).toBeNull();

  expect(
    getPreviewConfigFromSearch('?preview=1&route=https%3A%2F%2Fevil.example%2F')
      .route
  ).toBeNull();
});
