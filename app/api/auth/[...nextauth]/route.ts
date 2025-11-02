import NextAuth, { AuthOptions, Session, User as NextAuthUser } from "next-auth";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { JWT } from "next-auth/jwt";
import clientPromise from "../../../lib/mongodb-adapter";
import User from "@/app/lib/models/User";
import connectDB from "@/app/lib/mongodb";

// Extend the User type to include isAdmin, kycStatus, and subscriptionPlan
interface ExtendedUser extends NextAuthUser {
  isAdmin?: boolean;
  kycStatus?: string;
  subscriptionPlan?: 'free' | 'pro' | 'elite';
}

// Extend the Session type
interface ExtendedSession extends Session {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    isAdmin?: boolean;
    kycStatus?: string;
    subscriptionPlan?: 'free' | 'pro' | 'elite';
  };
}

export const authOptions: AuthOptions = {
  adapter: MongoDBAdapter(clientPromise),
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          return null;
        }

        await connectDB();
        
        // Check if the username is an email
        const isEmail = credentials.username.includes('@');
        
        // Find user by username or email
        let user;
        if (isEmail) {
          user = await User.findOne({ 
            email: credentials.username,
            isVerified: true // Only allow verified users to login
          });
        } else {
          user = await User.findOne({ 
            username: credentials.username,
            isVerified: true // Only allow verified users to login
          });
        }
        
        if (!user) {
          return null;
        }

        // Validate password
        if (!user.validatePassword(credentials.password)) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name || user.username, // Use display name if available, fallback to username
          email: user.email,
          isAdmin: user.isAdmin,
          kycStatus: user.kycStatus,
          subscriptionPlan: user.subscriptionPlan,
        };
      }
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }: { token: JWT; user?: ExtendedUser; trigger?: string; session?: any }) {
      if (user) {
        token.isAdmin = user.isAdmin;
        token.kycStatus = user.kycStatus;
        token.subscriptionPlan = user.subscriptionPlan;
      }
      
      // Handle session update trigger (when update() is called)
      if (trigger === "update" && session?.name) {
        token.name = session.name;
      }
      
      return token;
    },
    async session({ session, token }: { session: ExtendedSession; token: JWT }) {
      if (session.user && token.sub) {
        // Fetch fresh user data from database to get updated info
        try {
          await connectDB();
          const freshUser = await User.findById(token.sub);
          if (freshUser) {
            session.user.name = freshUser.name || freshUser.username; // Update display name
            session.user.image = freshUser.image; // Update profile image
            session.user.isAdmin = freshUser.isAdmin;
            session.user.kycStatus = freshUser.kycStatus;
            session.user.subscriptionPlan = freshUser.subscriptionPlan;
            session.user.id = token.sub;
          } else {
            // Fallback to token data if user not found
            session.user.isAdmin = token.isAdmin as boolean;
            session.user.kycStatus = token.kycStatus as string;
            session.user.subscriptionPlan = token.subscriptionPlan as 'free' | 'pro' | 'elite';
            session.user.id = token.sub;
          }
        } catch (error) {
          console.error('Error fetching fresh user data:', error);
          // Fallback to token data on error
          session.user.isAdmin = token.isAdmin as boolean;
          session.user.kycStatus = token.kycStatus as string;
          session.user.subscriptionPlan = token.subscriptionPlan as 'free' | 'pro' | 'elite';
          session.user.id = token.sub;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/signin',
    newUser: '/auth/profile-setup',
  },
  session: {
    strategy: "jwt" as const,
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
