export interface UserSummary {
  id: number;
  username: string;
  email?: string;
  bio: string;
  avatar_color: string;
  followers_count: number;
  following_count: number;
  posts_count: number;
  is_following: boolean;
  is_admin?: boolean;
}

export interface CommentItem {
  id: number;
  user: number;
  username: string;
  avatar_color: string;
  text: string;
  created_at: string;
}

export type VerificationStatus =
  | 'ai_generated'
  | 'manipulated'
  | 'suspicious'
  | 'authentic'
  | 'inconclusive'
  | 'unverified'
  | 'error';

export interface PostItem {
  id: number;
  author: UserSummary;
  image_url: string;
  caption: string;
  created_at: string;
  verification_status: VerificationStatus;
  is_ai_flagged: boolean;
  ai_assessment: string;
  ai_confidence: number;
  ai_explanation: string;
  ai_reasons: string[];
  deepguard_stages: Record<string, any>;
  deepguard_request_id: string;
  deepguard_processing_ms: number;
  verified_at: string | null;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  comments: CommentItem[];
}

export interface DeepGuardConfigData {
  api_url: string;
  masked_api_key: string;
  has_api_key: boolean;
  is_enabled: boolean;
  updated_by_username: string | null;
  updated_at: string;
}

export interface DeepGuardStats {
  total_posts: number;
  ai_flagged_posts: number;
  authentic_posts: number;
  unverified_posts: number;
}

