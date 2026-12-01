// Exercise Expo's published Web AES backend against an independent Node implementation.
jest.mock(
  require.resolve('expo-modules-core', {
    paths: [require.resolve('expo-crypto')]
  }),
  () => ({ CodedError: Error, UnavailabilityError: Error })
);
jest.mock('expo', () => ({
  NativeModule: class {},
  requireOptionalNativeModule: jest.fn(() => null),
  registerWebModule: (Module: new () => object) => new Module()
}));
jest.mock('expo-crypto/build/aes/ExpoCryptoAES', () =>
  jest.requireActual('expo-crypto/build/aes/ExpoCryptoAES.web')
);
jest.mock('expo-crypto/build/ExpoCrypto', () =>
  jest.requireActual('expo-crypto/build/ExpoCrypto.web')
);

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: require('node:crypto').webcrypto
  });
});
