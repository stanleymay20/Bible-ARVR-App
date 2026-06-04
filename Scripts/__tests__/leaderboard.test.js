const { Leaderboard, POINTS, MAX_USER_ID_LENGTH, MAX_NAME_LENGTH } = require('../leaderboard');

describe('Leaderboard', () => {
  let lb;

  beforeEach(() => {
    lb = new Leaderboard();
  });

  // ── addUser ───────────────────────────────────────────────────────────────

  describe('addUser', () => {
    it('adds a user successfully', () => {
      lb.addUser('alice', 'Alice');
      expect(lb.getUser('alice')).toMatchObject({ name: 'Alice', score: 0, streak: 0 });
    });

    it('new user starts with zero score and streak', () => {
      lb.addUser('alice', 'Alice');
      const u = lb.getUser('alice');
      expect(u.score).toBe(0);
      expect(u.streak).toBe(0);
      expect(u.lastActiveDate).toBeNull();
    });

    it('throws when adding a duplicate user id', () => {
      lb.addUser('alice', 'Alice');
      expect(() => lb.addUser('alice', 'Alice2')).toThrow('already exists');
    });

    it('throws for an empty user id', () => {
      expect(() => lb.addUser('', 'Alice')).toThrow('User ID');
    });

    it('throws when user id exceeds the max length', () => {
      const longId = 'a'.repeat(MAX_USER_ID_LENGTH + 1);
      expect(() => lb.addUser(longId, 'Alice')).toThrow(`${MAX_USER_ID_LENGTH} characters`);
    });

    it('throws for an empty name', () => {
      expect(() => lb.addUser('alice', '')).toThrow('Name');
    });

    it('throws when name exceeds the max length', () => {
      const longName = 'a'.repeat(MAX_NAME_LENGTH + 1);
      expect(() => lb.addUser('alice', longName)).toThrow(`${MAX_NAME_LENGTH} characters`);
    });
  });

  // ── removeUser ────────────────────────────────────────────────────────────

  describe('removeUser', () => {
    it('removes an existing user', () => {
      lb.addUser('alice', 'Alice');
      lb.removeUser('alice');
      expect(lb.getUser('alice')).toBeNull();
    });

    it('removes the user from buddy lists of other users', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.addBuddy('alice', 'bob');
      lb.removeUser('alice');
      expect(lb.getBuddies('bob')).not.toContain('alice');
    });

    it('throws for an unknown user', () => {
      expect(() => lb.removeUser('nobody')).toThrow('does not exist');
    });
  });

  // ── getUser ───────────────────────────────────────────────────────────────

  describe('getUser', () => {
    it('returns null for an unknown user', () => {
      expect(lb.getUser('nobody')).toBeNull();
    });

    it('returns a copy so mutations do not affect internal state', () => {
      lb.addUser('alice', 'Alice');
      const u = lb.getUser('alice');
      u.score = 9999;
      expect(lb.getScore('alice')).toBe(0);
    });
  });

  // ── awardPoints ───────────────────────────────────────────────────────────

  describe('awardPoints', () => {
    it('increases the user score', () => {
      lb.addUser('alice', 'Alice');
      lb.awardPoints('alice', 10);
      expect(lb.getScore('alice')).toBe(10);
    });

    it('accumulates multiple awards', () => {
      lb.addUser('alice', 'Alice');
      lb.awardPoints('alice', 10);
      lb.awardPoints('alice', 5);
      expect(lb.getScore('alice')).toBe(15);
    });

    it('throws for zero points', () => {
      lb.addUser('alice', 'Alice');
      expect(() => lb.awardPoints('alice', 0)).toThrow('positive integer');
    });

    it('throws for negative points', () => {
      lb.addUser('alice', 'Alice');
      expect(() => lb.awardPoints('alice', -5)).toThrow('positive integer');
    });

    it('throws for non-integer points', () => {
      lb.addUser('alice', 'Alice');
      expect(() => lb.awardPoints('alice', 2.5)).toThrow('positive integer');
    });

    it('throws for an unknown user', () => {
      expect(() => lb.awardPoints('nobody', 10)).toThrow('does not exist');
    });
  });

  // ── activity shortcut helpers ─────────────────────────────────────────────

  describe('activity point helpers', () => {
    beforeEach(() => lb.addUser('alice', 'Alice'));

    it('recordVerseRead awards VERSE_READ points', () => {
      lb.recordVerseRead('alice');
      expect(lb.getScore('alice')).toBe(POINTS.VERSE_READ);
    });

    it('recordChapterComplete awards CHAPTER_COMPLETE points', () => {
      lb.recordChapterComplete('alice');
      expect(lb.getScore('alice')).toBe(POINTS.CHAPTER_COMPLETE);
    });

    it('recordBookComplete awards BOOK_COMPLETE points', () => {
      lb.recordBookComplete('alice');
      expect(lb.getScore('alice')).toBe(POINTS.BOOK_COMPLETE);
    });

    it('recordBookmark awards BOOKMARK_ADDED points', () => {
      lb.recordBookmark('alice');
      expect(lb.getScore('alice')).toBe(POINTS.BOOKMARK_ADDED);
    });
  });

  // ── recordActivity / streak ───────────────────────────────────────────────

  describe('recordActivity', () => {
    beforeEach(() => lb.addUser('alice', 'Alice'));

    it('starts streak at 1 on first activity', () => {
      lb.recordActivity('alice', '2024-01-01');
      expect(lb.getStreak('alice')).toBe(1);
    });

    it('extends streak on consecutive days', () => {
      lb.recordActivity('alice', '2024-01-01');
      lb.recordActivity('alice', '2024-01-02');
      lb.recordActivity('alice', '2024-01-03');
      expect(lb.getStreak('alice')).toBe(3);
    });

    it('awards STREAK_BONUS points when streak extends', () => {
      lb.recordActivity('alice', '2024-01-01');
      lb.recordActivity('alice', '2024-01-02');
      expect(lb.getScore('alice')).toBe(POINTS.STREAK_BONUS);
    });

    it('does not change state when recording the same day twice', () => {
      lb.recordActivity('alice', '2024-01-01');
      lb.recordActivity('alice', '2024-01-01');
      expect(lb.getStreak('alice')).toBe(1);
    });

    it('resets streak to 1 after a gap', () => {
      lb.recordActivity('alice', '2024-01-01');
      lb.recordActivity('alice', '2024-01-03'); // skipped a day
      expect(lb.getStreak('alice')).toBe(1);
    });

    it('does not award bonus points when streak resets', () => {
      lb.recordActivity('alice', '2024-01-01');
      lb.recordActivity('alice', '2024-01-03'); // gap — no bonus
      expect(lb.getScore('alice')).toBe(0);
    });

    it('throws for an invalid date format', () => {
      expect(() => lb.recordActivity('alice', '01-01-2024')).toThrow('YYYY-MM-DD');
    });

    it('throws for a non-string date', () => {
      expect(() => lb.recordActivity('alice', 20240101)).toThrow('YYYY-MM-DD');
    });

    it('throws for a date that passes the regex but is not a real calendar date', () => {
      expect(() => lb.recordActivity('alice', '2024-13-01')).toThrow('not a valid calendar date');
    });

    it('throws for a date with an impossible day', () => {
      expect(() => lb.recordActivity('alice', '2024-02-30')).toThrow('not a valid calendar date');
    });
  });

  // ── buddy system ──────────────────────────────────────────────────────────

  describe('addBuddy', () => {
    beforeEach(() => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
    });

    it('creates a bidirectional buddy relationship', () => {
      lb.addBuddy('alice', 'bob');
      expect(lb.isBuddy('alice', 'bob')).toBe(true);
      expect(lb.isBuddy('bob', 'alice')).toBe(true);
    });

    it('throws when a user tries to buddy themselves', () => {
      expect(() => lb.addBuddy('alice', 'alice')).toThrow('own buddy');
    });

    it('throws for an unknown user', () => {
      expect(() => lb.addBuddy('alice', 'nobody')).toThrow('does not exist');
    });
  });

  describe('removeBuddy', () => {
    beforeEach(() => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.addBuddy('alice', 'bob');
    });

    it('removes the buddy connection bidirectionally', () => {
      lb.removeBuddy('alice', 'bob');
      expect(lb.isBuddy('alice', 'bob')).toBe(false);
      expect(lb.isBuddy('bob', 'alice')).toBe(false);
    });

    it('throws when the pair are not buddies', () => {
      lb.addUser('carol', 'Carol');
      expect(() => lb.removeBuddy('alice', 'carol')).toThrow('not a buddy');
    });
  });

  describe('isBuddy', () => {
    it('returns false for two users who are not buddies', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      expect(lb.isBuddy('alice', 'bob')).toBe(false);
    });

    it('returns false if either user does not exist', () => {
      lb.addUser('alice', 'Alice');
      expect(lb.isBuddy('alice', 'nobody')).toBe(false);
    });
  });

  describe('getBuddies', () => {
    it('returns an empty array for a user with no buddies', () => {
      lb.addUser('alice', 'Alice');
      expect(lb.getBuddies('alice')).toEqual([]);
    });

    it('returns all buddy ids', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.addUser('carol', 'Carol');
      lb.addBuddy('alice', 'bob');
      lb.addBuddy('alice', 'carol');
      expect(lb.getBuddies('alice').sort()).toEqual(['bob', 'carol'].sort());
    });

    it('throws for an unknown user', () => {
      expect(() => lb.getBuddies('nobody')).toThrow('does not exist');
    });
  });

  // ── rankings ──────────────────────────────────────────────────────────────

  describe('getRankings', () => {
    it('returns users sorted by score descending', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.awardPoints('bob', 50);
      lb.awardPoints('alice', 30);
      const rankings = lb.getRankings();
      expect(rankings[0].userId).toBe('bob');
      expect(rankings[1].userId).toBe('alice');
    });

    it('breaks score ties alphabetically by name', () => {
      lb.addUser('zara', 'Zara');
      lb.addUser('anna', 'Anna');
      const rankings = lb.getRankings();
      expect(rankings[0].name).toBe('Anna');
      expect(rankings[1].name).toBe('Zara');
    });

    it('includes score and streak in each entry', () => {
      lb.addUser('alice', 'Alice');
      lb.awardPoints('alice', 10);
      lb.recordActivity('alice', '2024-01-01');
      const [entry] = lb.getRankings();
      expect(entry.score).toBe(10);
      expect(entry.streak).toBe(1);
    });

    it('returns an empty array when no users exist', () => {
      expect(lb.getRankings()).toEqual([]);
    });
  });

  describe('getUserRank', () => {
    it('returns 1 for the top-ranked user', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.awardPoints('alice', 100);
      expect(lb.getUserRank('alice')).toBe(1);
    });

    it('returns correct rank among multiple users', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.addUser('carol', 'Carol');
      lb.awardPoints('carol', 30);
      lb.awardPoints('bob', 20);
      expect(lb.getUserRank('alice')).toBe(3);
    });

    it('throws for an unknown user', () => {
      expect(() => lb.getUserRank('nobody')).toThrow('does not exist');
    });
  });

  describe('getBuddyRankings', () => {
    it('returns rankings limited to the user and their buddies', () => {
      lb.addUser('alice', 'Alice');
      lb.addUser('bob', 'Bob');
      lb.addUser('carol', 'Carol');
      lb.addUser('dave', 'Dave');
      lb.addBuddy('alice', 'bob');
      lb.addBuddy('alice', 'carol');
      lb.awardPoints('dave', 999);

      const buddyRankings = lb.getBuddyRankings('alice');
      const ids = buddyRankings.map(e => e.userId);
      expect(ids).toContain('alice');
      expect(ids).toContain('bob');
      expect(ids).toContain('carol');
      expect(ids).not.toContain('dave');
    });

    it('throws for an unknown user', () => {
      expect(() => lb.getBuddyRankings('nobody')).toThrow('does not exist');
    });
  });
});
