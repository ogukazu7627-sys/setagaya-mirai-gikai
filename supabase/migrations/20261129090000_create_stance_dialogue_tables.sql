-- 立場をこえる対話（賛否を選び、あえて反対側の声を預かるAIと話して折衷案を探す）の保存先。
-- 案件ページのインタビュー（interview_*）やパブリックコメント（public_comment_*）とは別の機能で、表も分ける。
-- 題材の中身（声・事実・折衷の種）はコード側に持ち、ここには題材の slug だけを残す。

CREATE TABLE public.stance_dialogue_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_slug TEXT NOT NULL,
  user_id UUID NOT NULL,
  consent_version TEXT NOT NULL,
  consented_at TIMESTAMPTZ NOT NULL,
  initial_stance TEXT NOT NULL
    CHECK (initial_stance IN ('for', 'lean_for', 'lean_against', 'against')),
  reason_ids TEXT[] NOT NULL DEFAULT '{}',
  completed_at TIMESTAMPTZ,
  abandoned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 同じ題材で進行中の対話は、1人につき1つだけ。同時に2つ始まるのをここで止める。
CREATE UNIQUE INDEX stance_dialogue_active_session_idx
  ON public.stance_dialogue_sessions (topic_slug, user_id)
  WHERE completed_at IS NULL AND abandoned_at IS NULL;

CREATE INDEX stance_dialogue_sessions_topic_idx
  ON public.stance_dialogue_sessions (topic_slug, created_at);

CREATE TABLE public.stance_dialogue_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL
    REFERENCES public.stance_dialogue_sessions(id) ON DELETE CASCADE,
  turn_index INTEGER NOT NULL CHECK (turn_index >= 0),
  role TEXT NOT NULL CHECK (role IN ('user', 'counterpart')),
  phase TEXT NOT NULL
    CHECK (phase IN ('listen', 'exchange', 'mirror', 'handoff', 'pause')),
  content TEXT NOT NULL,
  source_ids TEXT[] NOT NULL DEFAULT '{}',
  quick_replies TEXT[] NOT NULL DEFAULT '{}',
  request_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- 対話の段階は発言の並びから組み立てる。同じ番の発言が2つ入ると段階が狂うので、ここで弾く。
  UNIQUE (session_id, turn_index, role)
);

CREATE INDEX stance_dialogue_messages_request_idx
  ON public.stance_dialogue_messages (session_id, request_id);

CREATE TABLE public.stance_dialogue_outcomes (
  session_id UUID PRIMARY KEY
    REFERENCES public.stance_dialogue_sessions(id) ON DELETE CASCADE,
  bridge_choice TEXT NOT NULL CHECK (bridge_choice IN ('bridge', 'no_bridge')),
  seed_ids TEXT[] NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  ai_card JSONB NOT NULL,
  final_card JSONB,
  stance_after TEXT
    CHECK (stance_after IN ('for', 'lean_for', 'lean_against', 'against')),
  generation_count INTEGER NOT NULL DEFAULT 1 CHECK (generation_count >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_stance_dialogue_sessions_updated_at
  BEFORE UPDATE ON public.stance_dialogue_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stance_dialogue_outcomes_updated_at
  BEFORE UPDATE ON public.stance_dialogue_outcomes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 政治的な意見を含むので、ポリシーは置かない（全拒否）。
-- 読み書きは Web のサーバー側（Service Role）だけが行い、本人確認はアプリ側で行う。
ALTER TABLE public.stance_dialogue_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stance_dialogue_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stance_dialogue_outcomes ENABLE ROW LEVEL SECURITY;
