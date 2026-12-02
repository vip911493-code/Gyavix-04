import assert from 'node:assert/strict';
import {
  extractPublicPlayerProfile,
  sanitizeAvatarUrl,
  sanitizeCallsignInput,
  sanitizeGoogleDisplayName,
  sanitizePublicStats,
} from '../src/game/friendsService.ts';
import {
  buildPublicStatsSnapshot,
  DEFAULT_SAVE,
  formatPlayTime,
  hydrateSaveObject,
  mergeSaveData,
  recordCompletedLevelEntry,
} from '../src/game/storage.ts';
import { LEVELS } from '../src/game/levels.ts';
import type { SaveData } from '../src/game/types.ts';

function makeAccountSaveA(): SaveData {
  const base = structuredClone(DEFAULT_SAVE);
  base.coins = 1850;
  base.crystals = 14;
  base.highestUnlocked = 11;
  base.defeatedBossIds = ['boss-valkyrie'];
  base.bossStats = {
    'boss-valkyrie': { defeated: true, bestScore: 4200, bestTime: 48.2, victories: 1 },
  };
  base.stats.totalPlayTimeSec = 1920;
  base.stats.totalCoinsCollected = 90;
  base.stats.totalCoinsEarned = 2400;
  base.stats.zeroDeathClears = 4;
  for (let i = 1; i <= 10; i++) {
    const lvl = LEVELS[i - 1];
    base.levelStats[lvl.id] = {
      completed: true,
      bestScore: 1000 + i * 100,
      bestCrystals: 1,
      bestTime: 22.5,
      stars: i % 2 === 0 ? 3 : 2,
    };
    base.recentCompletedLevels = recordCompletedLevelEntry(base.recentCompletedLevels, {
      levelId: lvl.id,
      levelNumber: lvl.number,
      levelName: lvl.name,
      stars: base.levelStats[lvl.id].stars,
      clearTime: 22.5,
      completedAtMs: 1_700_000_000_000 + i * 10_000,
    });
  }
  return hydrateSaveObject(base);
}

function makeAccountSaveB(): SaveData {
  const base = structuredClone(DEFAULT_SAVE);
  base.coins = 640;
  base.crystals = 7;
  base.highestUnlocked = 12;
  base.ownedItemIds.push('solaris');
  base.equipped.skinId = 'solaris';
  base.defeatedBossIds = ['boss-hydra'];
  base.stats.totalPlayTimeSec = 845;
  const lvl1 = LEVELS[0];
  const lvl11 = LEVELS[10];
  base.levelStats[lvl1.id] = {
    completed: true,
    bestScore: 2500,
    bestCrystals: 2,
    bestTime: 18.1,
    stars: 3,
  };
  base.levelStats[lvl11.id] = {
    completed: true,
    bestScore: 1900,
    bestCrystals: 1,
    bestTime: 31.4,
    stars: 2,
  };
  base.recentCompletedLevels = [
    {
      levelId: lvl11.id,
      levelNumber: lvl11.number,
      levelName: lvl11.name,
      stars: 2,
      clearTime: 31.4,
      completedAtMs: 1_700_000_500_000,
    },
  ];
  return hydrateSaveObject(base);
}

async function runTests() {
  // 1. Google avatarUrl & displayName sanitization
  assert.equal(
    sanitizeAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocLRealAvatar=s96-c'),
    'https://lh3.googleusercontent.com/a/ACg8ocLRealAvatar=s96-c',
  );
  assert.equal(sanitizeAvatarUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeAvatarUrl('data:image/png;base64,AAAA'), '');
  assert.equal(sanitizeAvatarUrl('http://insecure.example.com/pic.png'), '');
  assert.equal(sanitizeAvatarUrl('https://example.com/' + 'a'.repeat(520)), '');
  assert.equal(sanitizeAvatarUrl(null), '');

  assert.equal(sanitizeGoogleDisplayName('  Farhad\nAlam  '), 'Farhad Alam');
  assert.equal(sanitizeGoogleDisplayName(undefined), '');
  assert.equal(sanitizeCallsignInput('  Aether\tRunner  '), 'Aether Runner');

  // 2. Public profile extraction strictly excludes PII (email, password, private tokens)
  const rawUnsafeFirestoreDoc: Record<string, unknown> = {
    uid: 'uid_google_1',
    playerId: 'GRV-7K9P2M',
    callsign: 'SkyWalker',
    googleDisplayName: 'Alex Mercer',
    avatarMode: 'google',
    avatarUrl: 'https://lh3.googleusercontent.com/a/avatar123=s96-c',
    avatarPresetId: 'nova-core',
    equippedSkinId: 'vanguard',
    email: 'secret.user@gmail.com',
    passwordHash: 'should_never_leak',
    privateToken: 'tok_12345',
    publicStats: {
      levelsCompleted: 14,
      highestUnlocked: 15,
      totalStars: 38,
      coins: 1200,
      crystals: 9,
      bossesDefeated: 1,
      achievementsUnlocked: 5,
      totalPlayTimeSec: 1540,
      recentCompleted: [
        {
          levelId: LEVELS[13].id,
          levelNumber: LEVELS[13].number,
          levelName: LEVELS[13].name,
          stars: 3,
          clearTime: 24.8,
          completedAtMs: 1_700_000_123_000,
        },
      ],
    },
  };

  const publicProfile = extractPublicPlayerProfile('uid_google_1', rawUnsafeFirestoreDoc);
  const serialized = JSON.stringify(publicProfile);
  assert.equal('email' in publicProfile, false);
  assert.equal('passwordHash' in publicProfile, false);
  assert.equal('privateToken' in publicProfile, false);
  assert.ok(!serialized.includes('secret.user@gmail.com'));
  assert.ok(!serialized.includes('should_never_leak'));
  assert.equal(publicProfile.googleDisplayName, 'Alex Mercer');
  assert.equal(publicProfile.avatarUrl, 'https://lh3.googleusercontent.com/a/avatar123=s96-c');
  assert.equal(publicProfile.publicStats?.levelsCompleted, 14);
  assert.equal(publicProfile.publicStats?.recentCompleted.length, 1);

  // 3. Public stats validation & clamping
  const clamped = sanitizePublicStats({
    levelsCompleted: 999,
    highestUnlocked: 0,
    totalStars: -5,
    coins: 500,
    crystals: 3,
    bossesDefeated: 25,
    achievementsUnlocked: 4,
    totalPlayTimeSec: 3665,
    recentCompleted: [],
  });
  assert.ok(clamped);
  assert.equal(clamped.levelsCompleted, 100);
  assert.equal(clamped.highestUnlocked, 1);
  assert.equal(clamped.totalStars, 0);
  assert.equal(clamped.bossesDefeated, 10);

  // 4. Recent completed level deduplication & cap (8 local / 6 public)
  const saveA = makeAccountSaveA();
  const recentA = saveA.recentCompletedLevels ?? [];
  assert.equal(recentA.length, 8);
  assert.equal(recentA[0].levelNumber, 10);
  const duped = recordCompletedLevelEntry(recentA, {
    levelId: LEVELS[9].id,
    levelNumber: 10,
    levelName: LEVELS[9].name,
    stars: 3,
    clearTime: 22.0,
    completedAtMs: recentA[0].completedAtMs + 500,
  });
  assert.equal(duped.length, 8);

  const snapshotA = buildPublicStatsSnapshot(saveA);
  assert.equal(snapshotA.levelsCompleted, 10);
  assert.equal(snapshotA.highestUnlocked, 11);
  assert.equal(snapshotA.bossesDefeated, 1);
  assert.equal(snapshotA.recentCompleted.length, 6);
  assert.equal(snapshotA.totalPlayTimeSec, 1920);

  // 5. Two-account separation & cross-device merge idempotency
  const freshDevice = structuredClone(DEFAULT_SAVE);
  const restoredA = mergeSaveData(freshDevice, saveA);
  assert.equal(restoredA.coins, 1850);
  assert.equal(restoredA.crystals, 14);
  assert.equal(restoredA.highestUnlocked, 11);
  assert.ok(restoredA.defeatedBossIds.includes('boss-valkyrie'));
  assert.equal(restoredA.stats.totalPlayTimeSec, 1920);

  // Repeated merge does NOT double currencies or stats
  const restoredAgain = mergeSaveData(restoredA, saveA);
  assert.equal(restoredAgain.coins, 1850);
  assert.equal(restoredAgain.crystals, 14);
  assert.equal(restoredAgain.stats.totalPlayTimeSec, 1920);

  // Separate Account B remains isolated unless explicitly merged with itself
  const saveB = makeAccountSaveB();
  const restoredB = mergeSaveData(structuredClone(DEFAULT_SAVE), saveB);
  assert.equal(restoredB.coins, 640);
  assert.ok(restoredB.ownedItemIds.includes('solaris'));
  assert.equal(restoredB.equipped.skinId, 'solaris');
  assert.equal(restoredB.levelStats[LEVELS[9].id], undefined);
  assert.equal(restoredB.levelStats[LEVELS[10].id]?.completed, true);

  // 6. Play time formatting
  assert.equal(formatPlayTime(42), '42s');
  assert.equal(formatPlayTime(125), '2m 5s');
  assert.equal(formatPlayTime(3725), '1h 2m');

  console.log('ALL PROFILE INTEGRATION TESTS PASSED');
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('PROFILE INTEGRATION TEST FAILED:', err);
    process.exit(1);
  });
