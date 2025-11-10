import { IUser } from "@/models/User";

export function serializeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    isPaid: user.isPaid,
    planType: user.planType,
    trialEndsAt: user.trialEndsAt ? user.trialEndsAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    subUsersCount: user.subUsers?.length ?? 0,
  };
}

