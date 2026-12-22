import { deleteBlob, listKeys } from '../blobStore.web';
import { deleteAllVoiceNotes } from '../voiceNotes.web';

jest.mock('../blobStore', () => require('../blobStore.web'), { virtual: true });
jest.mock('../blobStore.web', () => ({
  putBlob: jest.fn(),
  getBlob: jest.fn(),
  deleteBlob: jest.fn(),
  listKeys: jest.fn(() => Promise.resolve([])),
}));

describe('clearing voice notes in the browser', () => {
  beforeEach(() => {
    deleteBlob.mockReset().mockResolvedValue(undefined);
    listKeys.mockReset().mockResolvedValue(['voice/a.webm', 'voice/b.webm']);
  });

  test('deletes every stored recording', async () => {
    await deleteAllVoiceNotes();
    expect(deleteBlob.mock.calls.map(([key]) => key)).toEqual(['voice/a.webm', 'voice/b.webm']);
  });

  test('reports a failed deletion, after trying the rest', async () => {
    deleteBlob.mockRejectedValueOnce(new Error('blocked'));
    await expect(deleteAllVoiceNotes()).rejects.toThrow('blocked');
    expect(deleteBlob).toHaveBeenCalledTimes(2);
  });

  test('reports storage that cannot be read', async () => {
    listKeys.mockRejectedValue(new Error('unavailable'));
    await expect(deleteAllVoiceNotes()).rejects.toThrow('unavailable');
  });
});
