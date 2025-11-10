import { IUser, User } from "@/models/User";

const MAX_REFRESH_TOKENS = 5;

export async function addRefreshToken(
  userId: string,
  token: string,
  expiresAt: Date
) {
  await User.updateOne(
    { _id: userId },
    {
      $push: {
        tokens: {
          $each: [{ token, expiresAt }],
          $slice: -MAX_REFRESH_TOKENS,
        },
      },
    }
  );
}

export async function replaceRefreshToken(
  userId: string,
  oldToken: string | undefined,
  newToken: string,
  expiresAt: Date
) {
  if (oldToken) {
    await User.updateOne(
      { _id: userId },
      { $pull: { tokens: { token: oldToken } } }
    );
  }

  await addRefreshToken(userId, newToken, expiresAt);
}

export async function removeRefreshToken(userId: string, token: string) {
  await User.updateOne(
    { _id: userId },
    { $pull: { tokens: { token } } },
    { strict: false }
  );
}

export function hasValidRefreshToken(user: IUser, token: string) {
  const now = new Date();
  return user.tokens.some(
    (stored) => stored.token === token && stored.expiresAt > now
  );
}

