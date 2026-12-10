import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { db } from '@/db/database';

vi.mock('./download', () => ({ downloadJSON: vi.fn() }));
import { downloadJSON } from './download';
import { saveBackup, backupMessage } from './backup';

const lastBackupAt = async () => (await db.settings.get(1))?.lastBackupAt;

beforeEach(async () => {
  await db.delete();
  await db.open();
  vi.mocked(downloadJSON).mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('saveBackup', () => {
  it('downloads the file where sharing files is not available', async () => {
    vi.stubGlobal('navigator', {});
    expect(await saveBackup()).toBe('downloaded');
    expect(downloadJSON).toHaveBeenCalledOnce();
    expect(await lastBackupAt()).toBeGreaterThan(0);
  });

  it('opens the share sheet on a phone and sends one JSON file', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, canShare: () => true });

    expect(await saveBackup()).toBe('shared');

    const file: File = share.mock.calls[0][0].files[0];
    expect(file.name).toMatch(/^trackexpense-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(await file.text()).app).toBe('track-expense');
    expect(downloadJSON).not.toHaveBeenCalled();
    expect(await lastBackupAt()).toBeGreaterThan(0);
  });

  it('does not count a closed share sheet as a backup', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'));
    vi.stubGlobal('navigator', { share, canShare: () => true });

    const outcome = await saveBackup();

    expect(outcome).toBe('cancelled');
    expect(backupMessage(outcome)).toBeNull();
    expect(downloadJSON).not.toHaveBeenCalled();
    expect(await lastBackupAt()).toBeUndefined();
  });

  it('falls back to a download when sharing fails for another reason', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('nope', 'NotAllowedError'));
    vi.stubGlobal('navigator', { share, canShare: () => true });
    expect(await saveBackup()).toBe('downloaded');
    expect(downloadJSON).toHaveBeenCalledOnce();
  });
});
