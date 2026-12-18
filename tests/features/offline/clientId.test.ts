import { createClientId } from '@/features/offline/clientId';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

function setCrypto(value: unknown) {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    writable: true,
    value,
  });
}

describe('createClientId', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    if (originalCrypto) {
      Object.defineProperty(globalThis, 'crypto', originalCrypto);
      return;
    }
    delete (globalThis as { crypto?: unknown }).crypto;
  });

  it('returns the platform uuid', () => {
    const randomUUID = jest.fn().mockReturnValue('platform-id');
    const random = jest.spyOn(Math, 'random');
    setCrypto({ randomUUID });

    expect(createClientId()).toBe('platform-id');
    expect(randomUUID).toHaveBeenCalledTimes(1);
    expect(random).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['without randomUUID', {}],
    ['with a non-function randomUUID', { randomUUID: 'not-a-function' }],
  ])('builds a version-4 id when crypto is %s', (_label, crypto) => {
    setCrypto(crypto);
    const rolls = [
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
      12, 13, 14,
    ];
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(() => rolls[index++] / 16);

    expect(createClientId()).toBe('01234567-89ab-4cde-b012-3456789abcde');
    expect(index).toBe(rolls.length);
  });

  it('keeps the variant bits when the random nibble is zero', () => {
    setCrypto(undefined);
    jest.spyOn(Math, 'random').mockReturnValue(0);

    const id = createClientId();

    expect(id).toBe('00000000-0000-4000-8000-000000000000');
    expect(id).toMatch(UUID_PATTERN);
  });
});
