'use strict';

/**
 * Leaderboard and buddy system — user scores, reading streaks, and rankings.
 */

const POINTS = {
  VERSE_READ: 5,
  CHAPTER_COMPLETE: 20,
  BOOK_COMPLETE: 100,
  BOOKMARK_ADDED: 2,
  STREAK_BONUS: 10, // awarded per day when a streak extends
};

const MAX_USER_ID_LENGTH = 64;
const MAX_NAME_LENGTH = 100;

class Leaderboard {
  constructor() {
    this._users = new Map();   // userId -> { name, score, streak, lastActiveDate }
    this._buddies = new Map(); // userId -> Set<buddyId>
  }

  // ── User management ──────────────────────────────────────────────────────

  addUser(userId, name) {
    this._assertValidId(userId);
    if (!name || typeof name !== 'string') {
      throw new Error('Name must be a non-empty string');
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new Error(`Name must not exceed ${MAX_NAME_LENGTH} characters`);
    }
    if (this._users.has(userId)) {
      throw new Error(`User "${userId}" already exists`);
    }
    this._users.set(userId, { name, score: 0, streak: 0, lastActiveDate: null });
    this._buddies.set(userId, new Set());
  }

  removeUser(userId) {
    this._assertExists(userId);
    this._users.delete(userId);
    this._buddies.delete(userId);
    // Remove this user from all buddy lists
    for (const buddySet of this._buddies.values()) {
      buddySet.delete(userId);
    }
  }

  getUser(userId) {
    const user = this._users.get(userId);
    if (!user) return null;
    return { ...user };
  }

  // ── Scoring ──────────────────────────────────────────────────────────────

  awardPoints(userId, points) {
    this._assertExists(userId);
    if (!Number.isInteger(points) || points <= 0) {
      throw new Error('Points must be a positive integer');
    }
    this._users.get(userId).score += points;
  }

  recordVerseRead(userId) {
    this.awardPoints(userId, POINTS.VERSE_READ);
  }

  recordChapterComplete(userId) {
    this.awardPoints(userId, POINTS.CHAPTER_COMPLETE);
  }

  recordBookComplete(userId) {
    this.awardPoints(userId, POINTS.BOOK_COMPLETE);
  }

  recordBookmark(userId) {
    this.awardPoints(userId, POINTS.BOOKMARK_ADDED);
  }

  getScore(userId) {
    this._assertExists(userId);
    return this._users.get(userId).score;
  }

  // ── Streak tracking ──────────────────────────────────────────────────────
  // dateStr format: 'YYYY-MM-DD'

  recordActivity(userId, dateStr) {
    this._assertExists(userId);
    this._assertValidDate(dateStr);
    const user = this._users.get(userId);

    if (!user.lastActiveDate) {
      user.streak = 1;
    } else if (dateStr === user.lastActiveDate) {
      return; // same day — no change
    } else if (this._isNextDay(user.lastActiveDate, dateStr)) {
      user.streak += 1;
      user.score += POINTS.STREAK_BONUS;
    } else {
      user.streak = 1; // streak broken
    }
    user.lastActiveDate = dateStr;
  }

  getStreak(userId) {
    this._assertExists(userId);
    return this._users.get(userId).streak;
  }

  // ── Buddy system ─────────────────────────────────────────────────────────

  addBuddy(userId, buddyId) {
    this._assertExists(userId);
    this._assertExists(buddyId);
    if (userId === buddyId) {
      throw new Error('A user cannot be their own buddy');
    }
    this._buddies.get(userId).add(buddyId);
    this._buddies.get(buddyId).add(userId);
  }

  removeBuddy(userId, buddyId) {
    this._assertExists(userId);
    this._assertExists(buddyId);
    if (!this._buddies.get(userId).has(buddyId)) {
      throw new Error(`"${buddyId}" is not a buddy of "${userId}"`);
    }
    this._buddies.get(userId).delete(buddyId);
    this._buddies.get(buddyId).delete(userId);
  }

  isBuddy(userId, buddyId) {
    if (!this._users.has(userId) || !this._users.has(buddyId)) return false;
    return this._buddies.get(userId).has(buddyId);
  }

  getBuddies(userId) {
    this._assertExists(userId);
    return Array.from(this._buddies.get(userId));
  }

  // ── Rankings ─────────────────────────────────────────────────────────────

  getRankings() {
    return Array.from(this._users.entries())
      .map(([id, data]) => ({ userId: id, name: data.name, score: data.score, streak: data.streak }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  getUserRank(userId) {
    this._assertExists(userId);
    const rankings = this.getRankings();
    return rankings.findIndex(entry => entry.userId === userId) + 1;
  }

  getBuddyRankings(userId) {
    this._assertExists(userId);
    const buddyIds = new Set(this._buddies.get(userId));
    buddyIds.add(userId);
    return this.getRankings().filter(entry => buddyIds.has(entry.userId));
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  _assertValidId(userId) {
    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID must be a non-empty string');
    }
    if (userId.length > MAX_USER_ID_LENGTH) {
      throw new Error(`User ID must not exceed ${MAX_USER_ID_LENGTH} characters`);
    }
  }

  _assertExists(userId) {
    this._assertValidId(userId);
    if (!this._users.has(userId)) {
      throw new Error(`User "${userId}" does not exist`);
    }
  }

  _assertValidDate(dateStr) {
    if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new Error('Date must be a string in YYYY-MM-DD format');
    }
    // Verify the date is a real calendar date using UTC rollover detection.
    const [year, month, day] = dateStr.split('-').map(Number);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() + 1 !== month ||
      d.getUTCDate() !== day
    ) {
      throw new Error(`"${dateStr}" is not a valid calendar date`);
    }
  }

  _isNextDay(prevDate, nextDate) {
    const prev = new Date(prevDate + 'T00:00:00Z');
    const next = new Date(nextDate + 'T00:00:00Z');
    const msPerDay = 86400000;
    return next - prev === msPerDay;
  }
}

module.exports = { Leaderboard, POINTS, MAX_USER_ID_LENGTH, MAX_NAME_LENGTH };
