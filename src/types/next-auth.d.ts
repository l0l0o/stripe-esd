import "next-auth";

declare module "next-auth" {
  interface User {
    isSubscribed: boolean;
  }
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      isSubscribed: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    isSubscribed: boolean;
  }
}
