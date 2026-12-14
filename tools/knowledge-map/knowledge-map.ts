import { z } from "zod";

export const conceptTypeSchema = z.enum([
  "method",
  "metric",
  "data",
  "concept",
  "other",
]);
export const importanceSchema = z.enum(["core", "supporting"]);
export const featureKindSchema = z.enum([
  "page",
  "component",
  "api",
  "provider",
]);
export const featureStatusSchema = z.enum(["done", "placeholder", "planned"]);
export const relationSchema = z.enum([
  "implements",
  "visualises",
  "explains",
  "evaluates",
]);

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const knowledgeDocumentSchema = z.object({
  id: z.string().regex(/^ws_2026_\d$/),
  file: z.string(),
  title: z.string(),
  topic: z.string(),
  pageCount: z.number().int().positive(),
});

export const conceptSourceSchema = z.object({
  document: z.string(),
  pages: z.array(z.number().int().positive()).min(1),
});

export const conceptSchema = z.object({
  id: slug,
  name: z.string(),
  summary: z.string(),
  technical: z.string(),
  type: conceptTypeSchema,
  importance: importanceSchema,
  sources: z.array(conceptSourceSchema).min(1),
  inferred: z.boolean().optional(),
  note: z.string().optional(),
});

export const featureSchema = z.object({
  id: slug,
  name: z.string(),
  kind: featureKindSchema,
  status: featureStatusSchema,
  path: z.string().optional(),
  route: z.string().optional(),
});

export const mappingSchema = z.object({
  concept: slug,
  feature: slug,
  relation: relationSchema,
  note: z.string(),
  inferred: z.boolean().optional(),
});

export const knowledgeMapSchema = z.object({
  documents: z.array(knowledgeDocumentSchema),
  concepts: z.array(conceptSchema),
  features: z.array(featureSchema),
  mappings: z.array(mappingSchema),
});

export type KnowledgeDocument = z.infer<typeof knowledgeDocumentSchema>;
export type Concept = z.infer<typeof conceptSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type Mapping = z.infer<typeof mappingSchema>;
export type KnowledgeMap = z.infer<typeof knowledgeMapSchema>;

export const KNOWLEDGE_MAP: KnowledgeMap = knowledgeMapSchema.parse({
  documents: [
    {
      id: "ws_2026_1",
      file: "Requirements/knowledge/ws_2026_1.pdf",
      title: "What Makes Up a Recommender System",
      topic:
        "An introduction to recommendation using a small shop example: finding similar users and items from ratings and predicting what a user will like.",
      pageCount: 28,
    },
    {
      id: "ws_2026_2",
      file: "Requirements/knowledge/ws_2026_2.pdf",
      title: "Evaluation of Recommender Systems",
      topic:
        "How to judge whether a recommender is good, using offline tests on logged data, online experiments with real users, user studies and best practices.",
      pageCount: 32,
    },
    {
      id: "ws_2026_3",
      file: "Requirements/knowledge/ws_2026_3.pdf",
      title: "Content-Based Recommendations",
      topic:
        "How to describe items by their features (using a recipe dataset), measure how similar items are, and recommend items similar to those a user liked.",
      pageCount: 31,
    },
    {
      id: "ws_2026_4",
      file: "Requirements/knowledge/ws_2026_4.pdf",
      title: "Knowledge-Based Recommendations",
      topic:
        "How to recommend using expert-encoded knowledge (constraints, utilities, case similarity), handle impossible requests, let users critique results, and combine this with learning and LLMs.",
      pageCount: 35,
    },
    {
      id: "ws_2026_5",
      file: "Requirements/knowledge/ws_2026_5.pdf",
      title: "Hybrid Recommendation Systems",
      topic:
        "How to combine collaborative, content-based and knowledge-based recommenders into hybrid systems, following Burke's seven hybrid types and the ensemble/monolithic/mixed designs.",
      pageCount: 18,
    },
    {
      id: "ws_2026_6",
      file: "Requirements/knowledge/ws_2026_6.pdf",
      title: "Explanations for Recommendations",
      topic:
        "What explanations for recommendations are, which goals they serve, and what different recommender algorithms (constraint-based, case-based, collaborative) can explain.",
      pageCount: 24,
    },
    {
      id: "ws_2026_7",
      file: "Requirements/knowledge/ws_2026_7.pdf",
      title: "Attacks on Recommender Systems",
      topic:
        "How fake ratings and fake user profiles manipulate recommender systems, the main attack types, how such attacks are detected, and how to build recommenders that resist them.",
      pageCount: 18,
    },
    {
      id: "ws_2026_8",
      file: "Requirements/knowledge/ws_2026_8.pdf",
      title: "Latent Variables in User-Item Matrices",
      topic:
        "Why sparse user-item rating matrices are a problem for neighbourhood methods and how dimensionality reduction (PCA, SVD, truncated SVD) turns them into dense latent representations.",
      pageCount: 12,
    },
  ],
  concepts: [
    {
      id: "user-item-rating-matrix",
      name: "User-item rating matrix",
      summary:
        "A table with one row per customer and one column per product, holding the star ratings people gave, with gaps where they gave none.",
      technical: "User-Item-Matrix (ratings r_{u,i}, row and column averages)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [4, 14, 15, 16, 17, 18, 19, 20],
        },
      ],
      note: "ws_2026_1.pdf: Pages 4 and 14-15 show the jacket table (Anna, Ben, Clara, later Alex with missing ratings); pages 16-20 are titled around the User-Item-Matrix.",
    },
    {
      id: "similar-users-and-items",
      name: "Similar users and similar items",
      summary:
        "Two people are alike if they rate things almost the same way; two products are alike if people rate both almost the same way.",
      technical:
        "Similar Items / Similar Users (sloppy vs. more precise definition)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [4, 5, 6, 7],
        },
      ],
    },
    {
      id: "normalized-absolute-rating-difference",
      name: "Normalized absolute rating difference",
      summary:
        "A first, simple way to score how alike two people or products are by comparing how far apart their ratings are.",
      technical: "Normalized Absolute Rating Difference (suggestion by Claude)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_1",
          pages: [5, 6, 7],
        },
      ],
      note: "ws_2026_1.pdf: Pages 5-7 are build steps of the same slide; only the similarity values table is given, no formula.",
    },
    {
      id: "mean-centering",
      name: "Centering ratings around the average",
      summary:
        "Subtract the average rating from each rating so that a very good and a very bad rating become opposite numbers.",
      technical:
        "Mean-centering (shift ratings around the average score; center outlier users around their own mean)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [8, 9, 10, 11, 12, 20],
        },
      ],
      note: "ws_2026_1.pdf: Page 12 adds centering each user around their own mean for outlier users (leading to adjusted cosine).",
    },
    {
      id: "pearson-correlation",
      name: "Pearson correlation similarity",
      summary:
        "A standard statistical score from -1 to +1 that says how strongly two people (or two products) rate things in the same direction.",
      technical:
        "Pearson correlation sim(u,v) over co-rated items I_uv; sim(i,j) over common raters U_ij",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [8, 9, 10, 11, 12, 16, 17, 18, 19],
        },
      ],
      note: "ws_2026_1.pdf: User version with formula on page 11; item version on page 12; worked similarities with Alex on pages 16-19.",
    },
    {
      id: "adjusted-cosine-similarity",
      name: "Adjusted cosine similarity",
      summary:
        "A way to score how alike two products are that first removes each person's habit of rating generally high or low.",
      technical:
        "Adjusted Cosine Similarity sim(i,j) with user-mean-centered ratings (r_{u,i} - r̄_u)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [12, 21, 22, 23],
        },
      ],
    },
    {
      id: "recommendation-problem",
      name: "The recommendation problem",
      summary:
        "Guess how a person would rate products they have not tried yet, and only suggest the ones they are predicted to like.",
      technical:
        "Principle of Recommendation: recommend only items predicted to be liked (predict unknown ratings)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [14, 15],
        },
      ],
    },
    {
      id: "recommender-systems-hypothesis",
      name: "Recommender systems hypothesis",
      summary:
        "People who agreed on many products in the past will probably agree on other products too.",
      technical: "Recommender Systems Hypothesis",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [16, 17, 18, 19],
        },
      ],
    },
    {
      id: "user-based-cf",
      name: "User-based collaborative filtering",
      summary:
        "Predict a person's rating of a product from the ratings of the few people most similar to them, giving closer matches more weight.",
      technical:
        "User-Based Collaborative Filtering; top-k neighbourhood N_i(u); r̂_{u,i} = r̄_u + Σ sim(u,v)(r_{v,i} − r̄_v) / Σ |sim(u,v)|",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [16, 17, 18, 19, 20, 24],
        },
      ],
      note: "ws_2026_1.pdf: k nearest users ranked by Pearson r on pages 16-19; workflow on page 20; prediction for Alex's jackets on page 24.",
    },
    {
      id: "item-based-cf",
      name: "Item-based collaborative filtering",
      summary:
        "Predict a person's rating of a product from how they rated the products most similar to it.",
      technical:
        "Item-based Collaborative Filtering; r̂_{u,i} = Σ_{j∈N_u(i)} sim(i,j) r_{u,j} / Σ |sim(i,j)|",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [21, 22, 23],
        },
      ],
    },
    {
      id: "top-n-recommendation",
      name: "Creating a top-N list",
      summary:
        "Predict a rating for every product the person has not rated, sort them, and show the best few.",
      technical:
        "Creating Recommendations: predict all unrated items, sort, present top n",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [24],
        },
      ],
    },
    {
      id: "cf-challenges",
      name: "Challenges of neighbourhood methods",
      summary:
        "Practical problems: too few similar people or ratings, how to treat opposite tastes, and very high computing cost.",
      technical:
        "Challenges 1-4: enough similar users, enough item ratings, negative similarities, huge resource consumption",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_1",
          pages: [24],
        },
      ],
    },
    {
      id: "data-sparsity",
      name: "Sparsity of interaction data",
      summary:
        "Most people have rated only a tiny share of products, so the ratings table is mostly empty.",
      technical: "Sparsity of interaction data (the item-user-matrix)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [24, 26, 27, 28],
        },
        {
          document: "ws_2026_8",
          pages: [4, 7, 10, 12],
        },
      ],
      note: "ws_2026_1.pdf: Importance judged from the 'main issue' wording; the deck gives it one slide (pages 26-28 are build steps) plus challenges 1-2 on page 24.",
    },
    {
      id: "content-based-recommendation",
      name: "Content-based recommendation",
      summary:
        "Recommend items by looking at what they contain, using search-engine techniques that weigh important words in documents.",
      technical:
        "TF-IDF approaches from Information Retrieval: Content-based Recommendations",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [26, 27, 28],
        },
        {
          document: "ws_2026_3",
          pages: [7, 8, 26, 27],
        },
      ],
      note: "ws_2026_1.pdf: Motivated by the second issue: CF knows nothing about users and items. ws_2026_3.pdf: Pages 7-8 include a diagram: rated recipes (Carbonara 5, Thai curry 4, Lentil soup 2) linked by feature similarity to not-yet-cooked recipes (Lasagna, Pad thai recommended; Bean stew not).",
    },
    {
      id: "dimensionality-reduction",
      name: "Latent factors (dimensionality reduction)",
      summary:
        "Replace the huge, mostly empty ratings table with a small number of hidden traits that describe people and products.",
      technical:
        "Dimensionality reduction; surface features substituted by Latent Factors",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_1",
          pages: [26, 27, 28],
        },
        {
          document: "ws_2026_8",
          pages: [8, 9, 10, 11, 12],
        },
      ],
    },
    {
      id: "embeddings",
      name: "Embeddings",
      summary:
        "Deep learning represents people and products as lists of numbers that capture hidden traits.",
      technical: "Embeddings are latent factors (Deep Learning)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_1",
          pages: [26, 27, 28],
        },
        {
          document: "ws_2026_3",
          pages: [19, 20, 21, 22, 23, 24],
        },
      ],
    },
    {
      id: "generative-ai-recommendation",
      name: "Generative AI for recommendation",
      summary:
        "Treat a person's ratings as a sequence or network forming a context, which generative AI can read together with text and images.",
      technical:
        "NLP view: ratings as sequences or graphs forming a context; Generative AI, multimodal comprehension",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_1",
          pages: [26, 27, 28],
        },
      ],
    },
    {
      id: "quality-perspectives",
      name: "Perspectives on a good recommender",
      summary:
        "Data scientists, shop owners and users each define 'good' differently: accuracy, more sales, or suggestions that fit and pleasantly surprise.",
      technical: "Machine Learning, Shop Operator and User perspectives",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [4],
        },
      ],
    },
    {
      id: "evaluation-validity-criteria",
      name: "Validity and reliability of evaluation",
      summary:
        "Questions to ask of any test: does it work on this data, on other data, is the data typical, does it react to change, does it help business?",
      technical:
        "Internal Validity, External Validity, Reliability, Sensitivity, Impact",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [4],
        },
      ],
    },
    {
      id: "evaluation-paradigms",
      name: "Evaluation paradigms compared",
      summary:
        "No single number shows a good recommender, so past-data tests, user studies and live experiments are combined, each with its own cost and weakness.",
      technical:
        "Evaluation Paradigms: offline (historical logs), user studies (lab, surveys), online (A/B tests, interleaving)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6],
        },
      ],
    },
    {
      id: "evaluation-pipeline",
      name: "The evaluation pipeline",
      summary:
        "Many cheap tests on past data narrow down candidates, then fewer costly live tests decide what launches, and new logs feed the next round.",
      technical:
        "Offline evaluation → Off-policy evaluation → Interleaving → A/B test → Launch (monitor KPIs and drift, keep logging)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7],
        },
      ],
      note: "ws_2026_2.pdf: Offline evaluation must be repeated with chronologically newer production data; user studies are an optional side step for perceived quality and trust.",
    },
    {
      id: "offline-evaluation",
      name: "Offline evaluation",
      summary:
        "Testing a recommender on stored past behaviour; cheap and repeatable, but blind to how real users would react now.",
      technical:
        "Offline evaluation on historical logs / fixed benchmark datasets",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6, 7, 9],
        },
      ],
      note: "ws_2026_2.pdf: Typical for research; 'fails the dynamics of user behavior' in production (pages 5-6).",
    },
    {
      id: "logged-data-bias",
      name: "Bias in logged data",
      summary:
        "Past records only show reactions to what the old system chose to show, so they are skewed toward that system.",
      technical:
        "Logs biased by the old system; logged data only shows feedback for items the old policy showed",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6, 23],
        },
      ],
    },
    {
      id: "mae",
      name: "Mean absolute error (MAE)",
      summary:
        "The average size of the gap between predicted and true ratings; easy to understand.",
      technical: "MAE = 1/|T| Σ |r̂_ui − r_ui|",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [9, 31],
        },
      ],
    },
    {
      id: "rmse",
      name: "Root mean square error (RMSE)",
      summary:
        "Like average rating error, but big mistakes count much more; the measure used in the Netflix Prize.",
      technical: "RMSE = sqrt(1/|T| Σ (r̂_ui − r_ui)²)",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [9, 31],
        },
      ],
    },
    {
      id: "top-k-evaluation",
      name: "Top-K ranking evaluation",
      summary:
        "Judge only the short list users actually see: how many good items appear in it and how high, at a list length matching the screen.",
      technical:
        "Ranking (top-K) accuracy metrics; cutoff K matching the UI (e.g. K = 10)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [10, 11, 12, 32],
        },
      ],
      note: "ws_2026_2.pdf: Motivated by the limitation that rating errors on never-seen items count as much as errors at the top. Checklist (page 32): choose primary metric and K before experiments.",
    },
    {
      id: "filter-bubble",
      name: "Filter bubble (discussion point)",
      summary:
        "A question raised for discussion: whether ranking-focused recommending narrows what people get to see.",
      technical:
        "Filter Bubble (points to consider, alongside relation to neural networks)",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [10, 11, 12],
        },
      ],
      inferred: true,
      note: "ws_2026_2.pdf: The slides only name 'Filter Bubble?' as a point to consider; the plain summary's wording is my interpretation, not slide text.",
    },
    {
      id: "precision-at-k",
      name: "Precision@K",
      summary:
        "Of the K items shown, the share that the user actually finds relevant.",
      technical: "Precision@K (not position-aware)",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [13],
        },
      ],
      note: "ws_2026_2.pdf: Typical use: when screen slots are scarce and every slot should be good.",
    },
    {
      id: "recall-at-k",
      name: "Recall@K",
      summary:
        "Of all the items a user finds relevant, the share that made it into the top K.",
      technical: "Recall@K (not position-aware)",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 13, 31],
        },
      ],
      note: "ws_2026_2.pdf: Used at large K (100-1000) for candidate generation/retrieval (page 31).",
    },
    {
      id: "hit-rate-at-k",
      name: "Hit rate@K",
      summary:
        "Scores 1 if at least one relevant item appears in the top K list, otherwise 0.",
      technical: "HitRate@K / HR@K",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [13, 31],
        },
      ],
      note: "ws_2026_2.pdf: Typical for leave-one-out setups and next-item/session recommendation.",
    },
    {
      id: "f1-at-k",
      name: "F1@K",
      summary: "A single score that balances Precision@K and Recall@K.",
      technical: "F1@K: harmonic mean of Precision@K and Recall@K",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [13],
        },
      ],
    },
    {
      id: "mrr",
      name: "Mean reciprocal rank (MRR)",
      summary:
        "Rewards lists where the first good item appears near the top; useful when the user needs just one good item.",
      technical: "MRR: 1/rank of the first relevant item, averaged over users",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [13, 31],
        },
      ],
    },
    {
      id: "map-at-k",
      name: "Mean average precision (MAP@K)",
      summary:
        "Averages how precise the list is at every point where a relevant item appears, then averages over users.",
      technical:
        "MAP@K: mean over users of average precision at each relevant hit",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [13],
        },
      ],
    },
    {
      id: "ndcg",
      name: "NDCG@K",
      summary:
        "Scores a ranked list by rewarding relevant items more the higher they appear, compared with the best possible order.",
      technical:
        "DCG@K = Σ (2^{rel_k} − 1)/log2(k+1); IDCG@K; NDCG@K = DCG@K / IDCG@K",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 13, 14, 15, 16, 17, 31],
        },
      ],
      note: "ws_2026_2.pdf: Worked example with K = 3 giving NDCG@3 ≈ 0.69 (pages 15-17). De-facto standard; supports graded relevance.",
    },
    {
      id: "auc",
      name: "AUC",
      summary:
        "The chance that a randomly picked relevant item is ranked above a randomly picked irrelevant one.",
      technical: "AUC (whole list); Group AUC (per-user)",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [13, 31],
        },
      ],
      note: "ws_2026_2.pdf: Used for CTR models and pairwise ranking; ignores top-heaviness. Cheat sheet pairs it with log loss and calibration for CTR/ranking models.",
    },
    {
      id: "per-user-macro-averaging",
      name: "Average per user first",
      summary:
        "Compute the score for each user, then average across users, so very active users do not dominate the result.",
      technical: "Macro-average: average per user first, then across users",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [14],
        },
      ],
    },
    {
      id: "metric-implementation-libraries",
      name: "Use tested metric libraries",
      summary:
        "Metric code differs between tools, so use a well-tested library and record which version you used.",
      technical:
        "Well-tested libraries (RecBole, Elliot, TorchMetrics); metric implementation and library version documented",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [14, 32],
        },
      ],
    },
    {
      id: "beyond-accuracy-metrics",
      name: "Beyond-accuracy metrics",
      summary:
        "Measures for shop owners and users besides accuracy, such as variety, newness, fairness and how much of the catalogue gets shown.",
      technical:
        "Metrics for the Provider and User Perspective; beyond-accuracy metrics; linear combination with predicted ratings",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18, 32],
        },
      ],
      note: "ws_2026_2.pdf: Page 18: new scores can be computed as linear combinations of predicted ratings and chosen additional metrics. Page 32: report beyond-accuracy metrics next to accuracy.",
    },
    {
      id: "catalog-coverage",
      name: "Catalog coverage",
      summary:
        "How much of the whole product range ever gets recommended to anyone.",
      technical:
        "Share of items appearing in any top-K list; Gini index or entropy of recommendation counts",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 18, 31],
        },
      ],
    },
    {
      id: "user-coverage",
      name: "User coverage",
      summary:
        "For how many users the system can produce at least some good recommendations.",
      technical:
        "Share of users with ≥ 1 hit; metrics split by cold-start vs. active users",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18],
        },
      ],
    },
    {
      id: "intra-list-diversity",
      name: "Intra-list diversity",
      summary:
        "How different the items within one person's list are from each other.",
      technical:
        "ILD: mean pairwise distance (1 − cosine similarity of embeddings or genres)",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 18],
        },
      ],
    },
    {
      id: "aggregate-diversity",
      name: "Aggregate diversity",
      summary:
        "Whether different people get different lists rather than everyone seeing the same items.",
      technical:
        "Distinct items across all lists; Jaccard distance between users' lists",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18],
        },
      ],
    },
    {
      id: "novelty",
      name: "Novelty",
      summary:
        "Whether recommended items are things the user probably did not know about, measured by how unpopular they are.",
      technical: "Mean self-information −log2 p(i), p(i) = item popularity",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18, 31],
        },
      ],
    },
    {
      id: "serendipity",
      name: "Serendipity",
      summary:
        "Whether recommended items are both relevant and unexpected, i.e. good finds a simple bestseller list would not have shown.",
      technical:
        "Relevant hits not recommended by a simple baseline (e.g. most-popular)",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18, 31],
        },
      ],
    },
    {
      id: "popularity-bias",
      name: "Popularity bias",
      summary:
        "The tendency to push already-popular items; a model can score well just by recommending the same bestsellers to everyone.",
      technical:
        "Average recommendation popularity (ARP); share of long-tail items (APLT)",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [16, 17, 18, 31],
        },
      ],
      note: "ws_2026_2.pdf: Pages 16-17 raise it as a discussion point about NDCG ('same bestsellers to everyone').",
    },
    {
      id: "calibration",
      name: "Calibration of recommendation lists",
      summary:
        "Whether the mix of a list, such as its genres, matches the mix of things the user has liked before.",
      technical:
        "KL divergence between genre distribution of history and of recommendations",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18],
        },
      ],
      note: "ws_2026_2.pdf: Page 31 also lists 'calibration' for CTR/ranking models; that refers to a different (probability) sense and is not cited here.",
    },
    {
      id: "fairness",
      name: "Fairness",
      summary:
        "Whether different user groups and different sellers or creators are treated equitably by the recommendations.",
      technical:
        "Accuracy gap across user groups; exposure share per provider vs. merit; provider exposure fairness",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18, 31],
        },
      ],
    },
    {
      id: "data-splitting",
      name: "Splitting data into training and test sets",
      summary:
        "How past data is divided into a learning part and a testing part; this choice changes results more than many model tweaks.",
      technical:
        "Strategies for Data Splitting (training and test data from a user-item-matrix)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [20],
        },
      ],
    },
    {
      id: "temporal-split",
      name: "Global temporal split",
      summary:
        "Train on everything before a cut-off date and test on what happened after, so no future information leaks into training.",
      technical: "Global temporal split; no future leakage",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 20, 32],
        },
      ],
    },
    {
      id: "leave-last-out",
      name: "Leave-last-out split",
      summary:
        "Keep each user's most recent interaction (or last few) for testing; suited to predicting the next item.",
      technical: "Leave-last-out (last interaction or last n per user)",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [20, 31],
        },
      ],
    },
    {
      id: "random-holdout",
      name: "Random holdout / k-fold",
      summary:
        "Randomly set aside part of each user's interactions for testing; only when dates are missing, because it leaks future information.",
      technical: "Random holdout / k-fold",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [20],
        },
      ],
    },
    {
      id: "user-based-split",
      name: "User-based split",
      summary:
        "Hold out entire users for testing, to check how the system handles people it has never seen.",
      technical:
        "User-based split (hold out whole users) for cold-start and inductive models",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [20],
        },
      ],
    },
    {
      id: "reproducibility-of-results",
      name: "Reproducibility and simple baselines",
      summary:
        "Studies found that carefully tuned simple methods matched or beat neural models once the test procedure was fixed.",
      technical: "Reproducibility studies (e.g. Ferrari et al., RecSys 2019)",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [20],
        },
      ],
    },
    {
      id: "full-catalog-ranking",
      name: "Full-catalog ranking",
      summary:
        "Rank every product in the catalogue when testing, and leave out items the user already had in training, the same way for all models.",
      technical:
        "Candidate scoring: full ranking over the whole catalog; exclude training-history items",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [21, 32],
        },
      ],
    },
    {
      id: "sampled-metrics",
      name: "Sampled metrics pitfall",
      summary:
        "Ranking the true item among only a few random others is cheaper but can flip which model looks best; avoid or correct it.",
      technical:
        "Sampled metrics (e.g. 100 random negatives; Krichene & Rendle, KDD 2020)",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [21, 32],
        },
      ],
    },
    {
      id: "strong-baselines",
      name: "Strong, equally tuned baselines",
      summary:
        "Always compare against simple standard methods, tuned as carefully as your own model.",
      technical:
        "Baselines: most-popular, item-kNN, tuned matrix factorization or EASE",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [22, 32],
        },
      ],
    },
    {
      id: "statistical-significance-testing",
      name: "Statistical rigour",
      summary:
        "Repeat runs with different random seeds, report confidence ranges and check whether differences between models are real.",
      technical:
        "Multiple seeds, confidence intervals, paired tests over users (paired t-test or Wilcoxon), correction for multiple comparisons",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [22, 32],
        },
      ],
    },
    {
      id: "off-policy-evaluation",
      name: "Off-policy (counterfactual) evaluation",
      summary:
        "Estimate how a new recommender would have done using records from the old one, by reweighting what the old one showed.",
      technical:
        "Counterfactual (off-policy) evaluation; logged propensities; IPS, SNIPS, DR",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 23, 31, 32],
        },
      ],
      note: "ws_2026_2.pdf: Requires logging propensities (probability the old system showed each item); checklist asks to log them in production. Cheat sheet adds checking the effective sample size of weights. DR is only named (pages 7, 31); 'more methods ... discussed elsewhere'.",
    },
    {
      id: "ips",
      name: "Inverse propensity scoring (IPS)",
      summary:
        "Weight each logged reaction by how much more or less likely the new system is to show that item than the old one.",
      technical: "V̂_IPS(π) = 1/n Σ π(a_i|x_i) r_i / π0(a_i|x_i)",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 23, 31],
        },
      ],
      note: "ws_2026_2.pdf: Unbiased but high variance when the new policy differs strongly from the logging policy.",
    },
    {
      id: "snips-clipped-ips",
      name: "Clipped IPS and SNIPS",
      summary:
        "Variants of reweighting that cap or rescale the weights, giving steadier estimates at the cost of a small bias.",
      technical: "Clipped IPS / SNIPS (self-normalized IPS)",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 23, 31],
        },
      ],
    },
    {
      id: "online-evaluation",
      name: "Online evaluation",
      summary:
        "Testing with real users on the live system, the final judge, because it captures real behaviour and feedback loops.",
      technical: "Online evaluation: the final arbiter",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6, 25, 26],
        },
      ],
    },
    {
      id: "ab-test",
      name: "A/B test",
      summary:
        "Randomly split users into groups that each see one version, then compare outcomes such as sales; needs lots of traffic and weeks.",
      technical: "A/B test",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6, 7, 25, 31],
        },
      ],
    },
    {
      id: "interleaving",
      name: "Interleaving",
      summary:
        "Mix two systems' lists for the same user and credit whichever system's items get clicked; far more sensitive than A/B for ranking.",
      technical: "Interleaving (team-draft, balanced)",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6, 7, 25, 31],
        },
      ],
      note: "ws_2026_2.pdf: Often 10-100x more sensitive than A/B for ranking preference; only measures relative click preference, not business KPIs.",
    },
    {
      id: "bandit-testing",
      name: "Multi-armed / contextual bandits",
      summary:
        "Shift more users toward the better-performing version while the test is still running, losing less along the way.",
      technical:
        "Multi-armed / contextual bandits (adaptive traffic allocation)",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [25],
        },
      ],
      note: "ws_2026_2.pdf: Harder to analyze; biased effect-size estimates.",
    },
    {
      id: "online-kpis",
      name: "Online engagement, business and retention metrics",
      summary:
        "Live numbers to track: clicks and watch time, purchases and revenue, and whether users keep coming back.",
      technical:
        "Engagement (CTR, add-to-cart, watch/dwell time, session length); Business (conversion rate, revenue per user, GMV, subscriptions); Retention (return rate, DAU/MAU, churn)",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 26, 31],
        },
      ],
      note: "ws_2026_2.pdf: Retention best reflects lasting value but moves slowly.",
    },
    {
      id: "guardrail-metrics",
      name: "Guardrail metrics",
      summary:
        "Safety numbers that must not get worse during a test, such as speed, errors, complaints and fair exposure for providers.",
      technical:
        "Guardrails: latency, error rates, complaint or 'not interested' rates, diversity of consumption, creator/provider exposure",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 26, 31, 32],
        },
      ],
    },
    {
      id: "online-test-pitfalls",
      name: "Pitfalls of online tests",
      summary:
        "Clicks can rise while satisfaction falls, early excitement fades, and shared marketplaces break the assumption that groups are independent.",
      technical:
        "Clickbait (CTR vs. satisfaction), novelty effects (run ≥ 2 weeks), network and marketplace effects (cluster designs)",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [26],
        },
      ],
    },
    {
      id: "feedback-loops",
      name: "Feedback loops",
      summary:
        "Recommendations change what users do, which changes the data the system later learns from; past data cannot show this.",
      technical: "Feedback loops (shown only online or via simulation)",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [7, 25, 29],
        },
      ],
      inferred: true,
      note: "ws_2026_2.pdf: The slides mention feedback loops without defining them; the summary's explanation of the loop is my wording. Page 7 shows production logs becoming next round's training data.",
    },
    {
      id: "user-studies",
      name: "User studies and surveys",
      summary:
        "Ask real people, in a lab, online or inside the product, whether recommendations feel useful, varied, trustworthy and well explained.",
      technical:
        "Lab or crowdsourced studies; ResQue and Knijnenburg et al. user-centric framework; in-product surveys",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [5, 6, 7, 28],
        },
      ],
      note: "ws_2026_2.pdf: Covers perceived accuracy, diversity, novelty, explanation quality, trust and intention to reuse; surveys can calibrate engagement proxies.",
    },
    {
      id: "user-simulation",
      name: "User simulation",
      summary:
        "Computer models of how users react over time, used to study long-term effects before launch; only as good as their assumptions.",
      technical: "User simulators (e.g. RecSim, KuaiSim)",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [29],
        },
      ],
    },
    {
      id: "llm-as-judge",
      name: "LLM as judge",
      summary:
        "A large language model rates how relevant or well explained recommendations are for a given user profile.",
      technical: "LLM-as-judge (LLM-based evaluation, emerging)",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [29],
        },
      ],
    },
    {
      id: "llm-user-agents",
      name: "LLM-powered user agents",
      summary:
        "AI agents built on language models pretend to be users who browse, click and give feedback.",
      technical: "LLM-powered user agents (e.g. RecAgent, Agent4Rec)",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [29],
        },
      ],
    },
    {
      id: "metric-cheat-sheet",
      name: "Metric cheat sheet by goal",
      summary:
        "A lookup table telling which main and extra measures to use for each goal, from star ratings to launch decisions.",
      technical: "Metric Cheat Sheet by Goal",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [31],
        },
      ],
    },
    {
      id: "results-by-user-segment",
      name: "Results by user segment",
      summary:
        "Report results separately for new, occasional and heavy users, since a system can work well for some and badly for others.",
      technical:
        "Breakdown by user segment (cold-start, light, heavy users); split by cold-start vs. active users",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_2",
          pages: [18, 32],
        },
      ],
    },
    {
      id: "best-practice-checklist",
      name: "Best-practice evaluation checklist",
      summary:
        "A ten-point list of what a sound evaluation must include, from choosing the metric early to a long online test before launch.",
      technical: "Best-Practice Checklist",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_2",
          pages: [32],
        },
      ],
      note: "ws_2026_2.pdf: Covers both offline items (metric and K, temporal split, full-catalog ranking, baselines, significance, beyond-accuracy, segments, library version) and online items (propensity logging, long-term metrics and guardrails).",
    },
    {
      id: "content-based-pipeline",
      name: "Content-based recommendation pipeline",
      summary:
        "Four steps: pick a user, collect what they liked and disliked, learn their taste from item features, then predict ratings for unseen items.",
      technical:
        "Pipeline for Content-Based Recommendations with liked items Iu+ (e.g. rated 4 or 5) and disliked items Iu-",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [26, 27],
        },
      ],
    },
    {
      id: "item-feature-representation",
      name: "Item features instead of ratings",
      summary:
        "Describe each item by its properties (for recipes: nutrition, effort, ingredients), which needs more data than a ratings table.",
      technical:
        "Content representation: features of items (cal, protein, carbohydrates, fat; duration, no. preparation steps; list of all ingredients)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [4, 5, 6],
        },
      ],
    },
    {
      id: "feature-engineering",
      name: "Feature engineering by purpose",
      summary:
        "Choosing which item properties to compare is a design decision that depends on what the recommender is for.",
      technical:
        "Feature engineering as a heuristic approach; features vs. purpose of the RS (nutritional values: Nutrition Counselling; complexity: Everyday Help for quick dishes; ingredients: Gourmet Preference Assistant)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [10, 11, 12, 19, 20, 21, 22, 23, 24],
        },
      ],
      note: "ws_2026_3.pdf: Pages 19-24 restate it as 'finding the best representation for items is a creative act (of engineering)'.",
    },
    {
      id: "nutritional-value-vector",
      name: "Nutrition vector",
      summary:
        "Represent each recipe as four numbers: calories, protein, carbohydrates and fat.",
      technical:
        "Numerical features: 4D vector (kcal, proteins, carbohydrates, fat), e.g. Cheddar Broccoli Casserole (97, 3.16087, 6.37818, 6.94262)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [13, 14, 15],
        },
      ],
    },
    {
      id: "nutrition-normalisation",
      name: "Nutrition normalisation",
      summary:
        "Rescale each nutrition number to between 0 and 1 so no single measure dominates the comparison.",
      technical: "Normalize each dimension separately in [0, 1]",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_3",
          pages: [13, 14],
        },
      ],
      note: "ws_2026_3.pdf: The slide does not name the normalisation method (e.g. min-max); only the [0, 1] target range is stated.",
    },
    {
      id: "recipe-clustering",
      name: "Clustering recipes",
      summary:
        "Once recipes are numeric vectors, they can be grouped into clusters of similar recipes and plotted in two dimensions.",
      technical:
        "Recipes can be clustered; figure: k-means clusters shown in PCA projection and t-SNE projection",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_3",
          pages: [13, 14],
        },
      ],
      note: "ws_2026_3.pdf: k-means, PCA and t-SNE appear only in the figure titles (embedded image), not in slide text.",
    },
    {
      id: "cosine-similarity",
      name: "Cosine similarity",
      summary:
        "Measures how similar two items are by the angle between their number lists, ignoring overall size.",
      technical:
        "Cosine between two nutritional value vectors; five nearest neighbors of Cheddar Broccoli Casserole",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [15],
        },
      ],
      note: "ws_2026_3.pdf: Typed as 'data' (similarity measure on item representations); no evaluation-metric meaning in this deck.",
    },
    {
      id: "preparation-effort-similarity",
      name: "Similarity by cooking effort",
      summary:
        "Recipes can also count as similar when they take the same time and number of steps to prepare.",
      technical:
        "Similar time and preparation steps needed (duration, preparation steps)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_3",
          pages: [16],
        },
      ],
      inferred: true,
      note: "ws_2026_3.pdf: Slide does not state which similarity measure is used; importance borderline (one worked table).",
    },
    {
      id: "tf-idf",
      name: "TF-IDF on ingredient lists",
      summary:
        "Treat each recipe's ingredient list as a document and weight ingredients by how distinctive they are across all recipes.",
      technical:
        "TF-IDF vector for each recipe relative to the corpus; similarity based on ingredients lists and TF-IDF (distances 0.3716-0.4920)",
      type: "data",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [17, 29, 30, 31],
        },
      ],
    },
    {
      id: "dice-coefficient",
      name: "Dice coefficient",
      summary:
        "Compares two recipes by counting shared ingredients relative to the total number of ingredients in both.",
      technical:
        "DICE-coefficient: 2 · |ingredients(ri) ∩ ingredients(rj)| / (|ingredients(ri)| + |ingredients(rj)|)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [18, 28],
        },
      ],
      note: "ws_2026_3.pdf: The intersection symbol was not extractable from the PDF text layer and was restored; the formula structure is otherwise as printed. Page 28 builds the probabilistic approach on it.",
    },
    {
      id: "cold-start",
      name: "Cold start",
      summary:
        "New users or new recipes have no history yet, so methods that learn from past ratings cannot help them.",
      technical: "Cold-start problem (new user / new item)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [19, 20, 21, 22, 23, 24],
        },
        {
          document: "ws_2026_4",
          pages: [7, 28],
        },
        {
          document: "ws_2026_5",
          pages: [4, 10, 17],
        },
      ],
      note: "ws_2026_5.pdf: Named as a CF/content-based weakness (p.4), the trigger for switching to knowledge/content-based recommenders (p.10), and eased by mixed hybrids (p.17).",
    },
    {
      id: "probabilistic-content-recommendation",
      name: "Probabilistic approach",
      summary:
        "Estimate the chance a user will rate an unseen recipe highly given which ingredients it contains, then recommend the most likely ones.",
      technical:
        "P(r(x) = c | in-list(i1) ∧ … ∧ in-list(iN)); choose top-k items by P(r(x) = 4 ∨ r(x) = 5 | …)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [28],
        },
      ],
      note: "ws_2026_3.pdf: Logical symbols (∧, ∨, ∈, and the truth value of in-list) were not extractable from the PDF text layer and were restored from context.",
    },
    {
      id: "mean-tfidf-user-profile",
      name: "Average-profile nearest neighbours",
      summary:
        "Average the ingredient vectors of recipes a user liked, then recommend unseen recipes closest to that average.",
      technical:
        "p(u) = 1/|Iu+| · Σ_{x∈Iu+} tf-idf(x); Option 1 – Simple Nearest Neighbor Approach (k most similar unseen items)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [29, 30, 31],
        },
      ],
    },
    {
      id: "linear-regression-user-profile",
      name: "Regression user profile",
      summary:
        "Learn how much each ingredient raises or lowers a user's rating, then predict ratings for unseen recipes and pick the top ones.",
      technical:
        "r(u, x) = b(u) + w(u) · tf-idf(x); b(u) user bias, w(u) weight vector over ingredients; Option 2 – Machine Learning Approach",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_3",
          pages: [29, 30, 31],
        },
      ],
    },
    {
      id: "knowledge-based-recommendation",
      name: "Knowledge-based recommendation",
      summary:
        "Recommendations come from rules and similarity measures written by experts, not learned from other users' behaviour.",
      technical:
        "Knowledge-based recommendations: rules, constraints, or similarity measures that experts encode in advance",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [4, 5, 6, 7],
        },
      ],
    },
    {
      id: "user-needs-and-domain-knowledge",
      name: "User needs and domain knowledge",
      summary:
        "Besides item facts, the system needs to know what the user needs and the situation, such as a daily calorie target and portion size.",
      technical:
        "Knowledge about item properties, user needs (daily kcal target 2,200) and domain/context knowledge (portion 300 gr = 291 kcal, 0.2 l wine = 180 kcal); reasoning e.g. constraint-based",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [4, 5, 6],
        },
      ],
    },
    {
      id: "knowledge-based-use-cases",
      name: "When to use knowledge-based recommenders",
      summary:
        "Best for rarely bought complex products, brand-new users, needs that change over time, and when decisions must be explained.",
      technical:
        "Rarely bought complex items; cold start; explicit, changing requirements; need for explanation and accountability",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [7],
        },
      ],
    },
    {
      id: "constraint-based-recommender",
      name: "Constraint-based recommender",
      summary:
        "Filter the catalogue with rules linking user requirements to product properties and return every item that satisfies all of them.",
      technical:
        "Constraint-based recommender: filter rules, compatibility/incompatibility rules; recommendation as a constraint satisfaction problem or conjunctive database query",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [9, 10, 11],
        },
      ],
    },
    {
      id: "maut",
      name: "Multi-attribute utility (MAUT)",
      summary:
        "Rank acceptable items by a weighted score over several attributes, with weights taken from the user's profile.",
      technical:
        "Multi-attribute utility theory (MAUT); utility over kcal (and complexity) weighted from the user profile",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [9, 10, 11, 31, 32, 33, 34],
        },
      ],
    },
    {
      id: "constraint-relaxation",
      name: "Conflict diagnosis and relaxation",
      summary:
        "When no item meets every requirement, find the smallest set of clashing wishes and suggest which to loosen.",
      technical:
        "Minimal sets of conflicting requirements (minimal conflict sets), diagnosis and repair, relaxations (e.g. substitute mascarpone with ricotta)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [12, 13, 14, 15, 21, 22, 23, 24, 35],
        },
      ],
    },
    {
      id: "quickxplain-fastdiag",
      name: "QuickXPlain and FastDiag",
      summary:
        "Named algorithms that quickly find the smallest sets of conflicting requirements and ways to fix them.",
      technical:
        "QuickXPlain and FastDiag compute minimal conflict sets and diagnoses efficiently",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [12, 13, 14, 15],
        },
      ],
    },
    {
      id: "case-based-recommender",
      name: "Case-based recommender",
      summary:
        "Find catalogue items most similar to what the user asked for, so something close is offered even without a perfect match.",
      technical:
        "Case-based recommenders: catalogue of past cases, per-attribute similarity functions; retrieves items most similar to the stated query; degrades gracefully",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [16, 17, 18, 19, 20],
        },
      ],
    },
    {
      id: "attribute-similarity",
      name: "Attribute similarity",
      summary:
        "Compare two items attribute by attribute, weight each attribute, and add the results into one similarity.",
      technical: "Weighted attribute similarity sim(C,Q) = Σ w_a · sim_a(C,Q)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [16],
        },
        {
          document: "ws_2026_6",
          pages: [20],
        },
      ],
      note: "ws_2026_6.pdf: Text extraction gave 'sim(C, Q) = wa · sima(C, Q)' with subscript 'a∈AQ'; the summation sign was not extracted and is reconstructed. Whether a normalizing denominator is shown could not be verified because the formula is not rendered as an image.",
    },
    {
      id: "critiquing",
      name: "Critiquing",
      summary:
        'The user reacts to a shown item, such as "like this but cheaper", and the system adjusts its suggestions.',
      technical:
        'Critiquing (e.g. "like this, but cheaper", "more megapixels"); refine step of the interaction loop',
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [17, 18, 19, 20, 25, 26, 35],
        },
      ],
    },
    {
      id: "unit-critique",
      name: "Unit critique",
      summary:
        "A critique that changes just one attribute, for example asking for something cheaper.",
      technical: "Unit critiques change one attribute",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [17, 18, 19, 20],
        },
      ],
    },
    {
      id: "compound-critique",
      name: "Compound critique",
      summary:
        "A critique that changes several attributes at once, for example cheaper and lighter.",
      technical:
        'Compound critiques change several at once ("cheaper and lighter")',
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [17, 18, 19, 20],
        },
      ],
    },
    {
      id: "dynamic-critique",
      name: "Dynamic critique",
      summary:
        "Combined critique suggestions generated from the items still available, so options fit what is actually left.",
      technical:
        "Dynamic critiques: compound critiques mined from the remaining candidates (adaptation to candidates)",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [17, 18, 19, 20],
        },
      ],
    },
    {
      id: "knowledge-based-interaction-flow",
      name: "Interaction flow",
      summary:
        "The loop: ask for needs, filter or retrieve items, fix failures, rank, explain, then let the user refine.",
      technical:
        "Typical interaction flow: elicit requirements, filter or retrieve, handle failure, rank (utility or similarity), explain, refine",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [21, 22, 23, 24, 25, 26, 35],
        },
      ],
    },
    {
      id: "requirement-elicitation",
      name: "Requirement elicitation",
      summary:
        "Ask the user what they need through a dialogue or form, skipping irrelevant questions and offering default answers.",
      technical:
        "Elicit requirements via conversational dialogue or form; personalised by skipping irrelevant questions or proposing default values",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [21, 22, 23, 24, 35],
        },
      ],
    },
    {
      id: "explainability",
      name: "Explanations",
      summary:
        "The system tells the user why each item was recommended, such as fitting their budget.",
      technical:
        'Explain step ("recommended because it fits your budget and supports 4K video"); transparency, explanation and accountability',
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [7, 25, 26, 28, 35],
        },
      ],
    },
    {
      id: "conversational-recommender",
      name: "Conversational recommender",
      summary:
        "Because of the back-and-forth dialogue, most knowledge-based systems work as conversations with the user.",
      technical:
        "This dialogue makes most knowledge-based systems conversational recommenders",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [25, 26],
        },
      ],
    },
    {
      id: "knowledge-based-strengths",
      name: "Strengths of knowledge-based systems",
      summary:
        "No cold start, easy to explain, handles strict rules like legal requirements, reacts instantly to changed wishes, suits high-stakes decisions.",
      technical:
        "Strengths: no cold start, transparency, hard constraints and deterministic rules, immediate response to changing preferences, high-stakes complex decisions",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [28],
        },
      ],
    },
    {
      id: "knowledge-based-weaknesses",
      name: "Weaknesses of knowledge-based systems",
      summary:
        "Experts must build and maintain the rules, the system cannot capture taste, and it does not learn from other users.",
      technical:
        "Weaknesses: knowledge-acquisition bottleneck; not about taste; no learning from population behaviour unless combined with other methods",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [29],
        },
      ],
    },
    {
      id: "knowledge-acquisition-bottleneck",
      name: "Knowledge-acquisition bottleneck",
      summary:
        "Writing and maintaining all the rules and similarity measures needs costly expert effort.",
      technical:
        "Knowledge-acquisition bottleneck: experts and knowledge engineers build and maintain rules and similarity metrics",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [29, 32, 33, 34],
        },
      ],
    },
    {
      id: "hybrid-recommender",
      name: "Hybrid recommender",
      summary:
        "Combine two or more recommendation methods so each covers the other's weak spots.",
      technical: "Hybrid recommender system",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [31],
        },
        {
          document: "ws_2026_5",
          pages: [4, 5, 18],
        },
      ],
      note: "ws_2026_5.pdf: Page 4 lists the weaknesses per approach: collaborative filtering (cold start for users and items, sparsity, popularity bias, poor handling of outlier users, no item knowledge); content-based (user cold start, overspecialization and no serendipity, depends on attribute quality); knowledge-based (personalizes poorly over time). Page 5: hybrids can also combine several models of the same type.",
    },
    {
      id: "burke-hybrid-taxonomy",
      name: "Burke's hybrid taxonomy",
      summary:
        "A known classification of ways to combine recommenders: weighted, switching, cascade and feature augmentation.",
      technical:
        "Burke's taxonomy of hybrid designs (weighted, switching, cascade, feature augmentation)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_4",
          pages: [31],
        },
        {
          document: "ws_2026_5",
          pages: [6, 18],
        },
      ],
      note: "ws_2026_5.pdf: Key takeaways: the taxonomy is not exhaustive; the best real-world systems mix ideas from several types.",
    },
    {
      id: "learning-knowledge",
      name: "Learning the knowledge",
      summary:
        "Reduce expert effort by learning utility weights, similarity weights or constraints from interaction logs and data.",
      technical:
        "Learn MAUT weights or similarity weights from interaction logs; learn constraints from data (data mining, knowledge mining)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [32, 33, 34],
        },
      ],
    },
    {
      id: "knowledge-graph-embeddings",
      name: "Knowledge graphs and embeddings",
      summary:
        "Store knowledge as a graph of connected facts, turn it into numeric vectors with deep learning, and combine with other data.",
      technical:
        "Encode knowledge in knowledge graphs; encode with Deep Learning models; embeddings combined with other information",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [32, 33, 34],
        },
      ],
    },
    {
      id: "llm-knowledge-based",
      name: "LLMs with knowledge-based engines",
      summary:
        "A language model handles the conversation and explanations, while a rule engine or catalogue search keeps recommendations factual.",
      technical:
        "LLMs for requirement elicitation and explanation; constraint solvers or retrieval over a product catalogue keep recommendations grounded (cf. RAG)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_4",
          pages: [35],
        },
      ],
      note: "ws_2026_4.pdf: Diagram (embedded image) shows lanes User / LLM layer / Knowledge-based engine: request, parse to constraints, filter catalog, matches found?, diagnose conflicts (minimal relaxations) or rank items (utility or similarity), ask to relax / present and explain, critique or accept, decision.",
    },
    {
      id: "top-level-hybrid-designs",
      name: "Three top-level hybrid designs",
      summary:
        "Hybrids fall into three broad designs: combining finished recommenders' outputs, building one merged algorithm, or showing several recommenders' results side by side.",
      technical:
        "Top-level designs: Ensemble, Monolithic, Mixed (core idea, change in existing recommenders, output)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [5],
        },
      ],
    },
    {
      id: "ensemble-hybrid",
      name: "Ensemble hybrid",
      summary:
        "Several existing recommenders run as black boxes and their outputs are combined into one score or ranking.",
      technical:
        "Ensemble design: combine outputs of recommenders used as black boxes; output is one combined score or ranking",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [5, 8, 14, 18],
        },
      ],
      note: "ws_2026_5.pdf: Key takeaways (p.18): what decides ensemble vs. monolithic is whether the component recommenders can be used unchanged. Page 14: feature augmentation approaches are mostly ensembles. Both Netflix Prize winners were ensembles (p.5).",
    },
    {
      id: "monolithic-hybrid",
      name: "Monolithic hybrid",
      summary:
        "A single integrated algorithm is built that uses several kinds of data, changing or merging the original components.",
      technical:
        "Monolithic design: one integrated algorithm built from several data types; components are changed or merged; one combined score",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [5, 14, 15, 16, 18],
        },
      ],
      note: "ws_2026_5.pdf: Meta-level (p.15) and feature combination (p.16) are labelled monolithic; feature augmentation becomes monolithic when the downstream model must be modified (p.14).",
    },
    {
      id: "parallel-hybrid-design",
      name: "Parallel ensemble design",
      summary:
        "Several recommenders work on the same input at the same time and their predictions are combined at the end.",
      technical:
        "Parallel design: Recommender 1..q receive the input, predictions P1..Pq go to a COMBINE step",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 8, 9, 10],
        },
      ],
      note: "ws_2026_5.pdf: Page 8 is a figure (parallel and sequential designs) attributed to Aggarwal's Recommender Systems book; read from the embedded image.",
    },
    {
      id: "sequential-hybrid-design",
      name: "Sequential ensemble design",
      summary:
        "Recommenders run one after another, each using the previous one's output, before the results are combined.",
      technical:
        "Sequential design: Recommender 1 -> Recommender 2 -> ... -> Recommender q -> COMBINE, with the input and earlier predictions also passed along",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 8, 11, 12, 13, 14],
        },
      ],
      note: "ws_2026_5.pdf: Page 8 figure read from the embedded image.",
    },
    {
      id: "weighted-hybrid",
      name: "Weighted hybrid",
      summary:
        "The final prediction adds up the predictions of several recommenders, each multiplied by a weight learned from past ratings.",
      technical:
        "Weighted (parallel): weighted sum of component predictions; weights learned on held-out ratings by linear regression optimizing MSE or MAE with weight regularization; components then retrained on all data",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 9],
        },
      ],
    },
    {
      id: "homogeneous-heterogeneous-hybrids",
      name: "Homogeneous vs. heterogeneous data sources",
      summary:
        "A hybrid can combine different models on the same ratings data, or models that each use a different kind of data.",
      technical:
        "Data Sources for Hybrids: homogeneous (different collaborative models or matrix factorization variants on the same ratings matrix) vs. heterogeneous (e.g. collaborative + content-based, collaborative + knowledge-based)",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_5",
          pages: [9],
        },
      ],
    },
    {
      id: "switching-hybrid",
      name: "Switching hybrid",
      summary:
        "The system picks one recommender depending on the situation, for example a knowledge-based one until enough ratings exist.",
      technical:
        "Switching (parallel): model selection; cold start: use knowledge-based or content-based recommender while ratings are scarce, switch to collaborative as ratings accumulate (Zanker and Jessenitschnig 2009)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 10],
        },
      ],
    },
    {
      id: "bucket-of-models",
      name: "Bucket of models",
      summary:
        "Several models are trained for the same recommendation task, possibly on different parts or kinds of data, and the system chooses among them.",
      technical:
        "Bucket of Models: several models trained for the same task, on a subset of the training data or on heterogeneous data (user-item ratings and item content)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_5",
          pages: [10],
        },
      ],
      note: "ws_2026_5.pdf: Presented as a form of switching; the slide does not state the selection rule.",
    },
    {
      id: "cascade-hybrid",
      name: "Cascade hybrid",
      summary:
        "A first recommender roughly ranks and filters items, then a second one refines the order, for example by breaking ties.",
      technical:
        "Cascade (sequential): successive refinement; EntreeC: knowledge-based stage groups items into buckets, collaborative stage ranks within each bucket (Burke 2002)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 11, 12, 13],
        },
      ],
      note: "ws_2026_5.pdf: The first stage takes priority; the second stage is cheap because it only searches a small set of items.",
    },
    {
      id: "boosting-for-cf",
      name: "Boosting for collaborative filtering",
      summary:
        "Models are trained one after another on resampled ratings, giving badly predicted ratings more weight each round, then combined.",
      technical:
        "Boosting adapted from AdaBoost: sample user-item matrix with replacement, equal initial weights 1/N, train model h_t, weighted error eps_t, well-predicted ratings lose weight and poorly predicted gain weight, repeat T times, combine h_1..h_T (Bar et al. 2013)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [12, 13, 18],
        },
      ],
      note: "ws_2026_5.pdf: Page 13 is a figure (read from the embedded image) showing the four-step loop: rating matrix, sample, train model, update weights, then ensemble after T rounds. Placed under the Cascade heading in the deck.",
    },
    {
      id: "feature-augmentation-hybrid",
      name: "Feature augmentation hybrid",
      summary:
        "One recommender's output is turned into extra input features for the next recommender, similar to stacking.",
      technical:
        "Feature Augmentation (sequential), similar to stacking in classification; examples: Libra (Amazon related authors/titles as features for a naive Bayes content classifier), pseudo-ratings (content-based model densifies ratings matrix, inferred ratings weighted less), GroupLens filterbots (artificial users generating ratings)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 14],
        },
      ],
      note: "ws_2026_5.pdf: Mostly ensembles; monolithic when the downstream model must be modified. Reference: Mooney and Roy 2000.",
    },
    {
      id: "meta-level-hybrid",
      name: "Meta-level hybrid",
      summary:
        "The whole model learned by one recommender, such as word profiles of users, becomes the input for a second recommender.",
      technical:
        "Meta-Level (monolithic), collaboration via content: model of RS 1 is input to RS 2; Pazzani's system represents users by vectors of discriminative words, finds peer groups, collaborative RS 2 predicts ratings from these peer groups",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 15],
        },
      ],
      note: "ws_2026_5.pdf: Page 15 includes an image table of user word weights (users Sayani, John, Mary, Peter, Jack; words beef, roasted, lamb, fried, eggs), read from the embedded image. Reference: Pazzani 1999.",
    },
    {
      id: "feature-combination-hybrid",
      name: "Feature combination hybrid",
      summary:
        "Data from several sources is merged into one shared representation, and a single algorithm learns from all of it.",
      technical:
        "Feature Combination (monolithic): RIPPER classifier on content features augmented with collaborative information; ratings grouped by genre or keyword columns added to the ratings matrix (m x (n+d)); joint objective J = Collaborative + beta * Content + Regularization",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [6, 16],
        },
      ],
      note: "ws_2026_5.pdf: The slide text prints the objective as 'Collaborative + ·betaContent + Regularization' (the word 'beta' appears literally); rendered here as beta * Content. Performance of RIPPER depends on hand-picked features. Reference: Basu, Hirsh and Cohen 1998.",
    },
    {
      id: "mixed-hybrid",
      name: "Mixed hybrid",
      summary:
        "Results from several recommenders are shown together in the display rather than merged into one score.",
      technical:
        "Mixed: recommendations combined in presentation, not by merging scores; suits composite items (personalized TV schedule; tourism bundles kept consistent by constraint satisfaction)",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [5, 6, 17],
        },
      ],
      note: "ws_2026_5.pdf: Eases the new-item problem, but conflicts must be resolved when there are more candidates than slots; often paired with knowledge-based components. References: Burke et al. 1997 (FindMe); Zanker et al. 2007.",
    },
    {
      id: "bias-variance-ensembles",
      name: "Bias-variance view of ensembles",
      summary:
        "Ensemble theory carries over to recommenders: averaging-style methods reduce random error, boosting reduces systematic error, with some adaptation needed.",
      technical:
        "Bias-variance decomposition applies to collaborative filtering; bagging and randomness injection reduce variance, boosting reduces bias; need adapting because training and test entries are not cleanly separated",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_5",
          pages: [18],
        },
      ],
      inferred: true,
      note: "ws_2026_5.pdf: Appears only on the Key takeaways slide; bagging and randomness injection are not explained elsewhere in this deck. Importance set to core only because of the summary-slide rule.",
    },
    {
      id: "real-world-hybrids",
      name: "Real-world hybrids mix types",
      summary:
        "The best real systems, such as the Netflix Prize winners, combine ideas from several hybrid types rather than following one.",
      technical: "Netflix Prize winning ensembles; taxonomy not exhaustive",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_5",
          pages: [5, 18],
        },
      ],
    },
    {
      id: "kinds-of-explanation",
      name: "Four kinds of explanation",
      summary:
        "There is no single theory of explanation; one classification splits explanations into functional, causal, intentional and scientific kinds.",
      technical:
        "Four Kinds of Explanation (Brewer, Chinn and Samarapungavan 1998): explanation type, primary focus, typical recommender paradigm",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [4],
        },
      ],
    },
    {
      id: "functional-explanation",
      name: "Functional explanation",
      summary:
        "Explains a recommendation by how useful the item is and how well it matches the user's stated requirements.",
      technical:
        "Functional: item utility and requirement matching; typical of knowledge-based and constraint-based systems",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [4],
        },
      ],
    },
    {
      id: "causal-explanation",
      name: "Causal explanation",
      summary:
        "Explains a recommendation by what directly triggered it, such as the user's past actions.",
      technical:
        "Causal: direct triggers and past user actions; typical of content-based and session-based systems",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [4],
        },
      ],
    },
    {
      id: "intentional-explanation",
      name: "Intentional explanation",
      summary:
        "Explains a recommendation through people's goals, preferences and social behaviour, such as what similar users liked.",
      technical:
        "Intentional: goals, preferences, and social behavior; typical of collaborative filtering and social recommenders",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [4],
        },
      ],
    },
    {
      id: "scientific-explanation",
      name: "Scientific explanation",
      summary:
        "Explains a recommendation through general laws, rules or statistical models behind it.",
      technical:
        "Scientific: general laws, rules, and statistical models; typical of model-based and rule-based systems",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [4],
        },
      ],
    },
    {
      id: "pragmatic-explanation-definition",
      name: "Pragmatic definition of explanation",
      summary:
        "An explanation is extra information about a recommendation that is delivered together with it.",
      technical:
        "Explanation is information about the recommendation being made, sent along with the recommendation",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [5, 6, 7],
        },
      ],
      note: "ws_2026_6.pdf: Pages 5, 6 and 7 have identical extracted text (incremental build of one slide); any differences are graphical only.",
    },
    {
      id: "provider-vs-consumer-purpose",
      name: "Seller vs. buyer purposes",
      summary:
        "Sellers want explanations that convince people to buy, while buyers want reasons that justify a good decision.",
      technical:
        "Communicate Purpose: provider and consumer use explanations for different ends; goals must be specified by comparing recommended items and explanations in several aspects",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [5, 6, 7, 24],
        },
      ],
      note: "ws_2026_6.pdf: Conclusions (p.24): explanations can support good decisions or be misused to push buyers toward what benefits only the seller.",
    },
    {
      id: "explanation-goals",
      name: "Goals of explanations",
      summary:
        "A list of ten things an explanation can aim for, such as transparency, trust, persuasion, better decisions or saving time.",
      technical:
        "Goals of Explanations (Tintarev and Masthoff 2011): Transparency, Validity, Trustworthiness, Persuasiveness, Effectiveness, Efficiency, Satisfaction, Relevance, Comprehensibility, Education",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 9, 10, 11, 12, 13, 14],
        },
      ],
    },
    {
      id: "transparency",
      name: "Transparency",
      summary:
        "The explanation shows how the system reached the recommendation so the user can correct wrong assumptions.",
      technical: "Transparency goal",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 9, 10, 11, 12, 13, 14, 21],
        },
      ],
      note: "ws_2026_6.pdf: Transparency builds trust (p.9-11); in CF it is reached by showing the computation of the prediction (p.12-14); explaining CF's word-of-mouth process improves transparency (p.21).",
    },
    {
      id: "validity",
      name: "Validity",
      summary:
        "The explanation lets users check whether a recommendation really fits their needs, for example by comparing wanted and offered features.",
      technical: "Validity goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 12, 13, 14],
        },
      ],
      note: "ws_2026_6.pdf: Not reached by the collaborative approach according to the p.12-14 table.",
    },
    {
      id: "trustworthiness",
      name: "Trustworthiness",
      summary:
        "The explanation reduces the user's uncertainty about how good a recommendation is.",
      technical: "Trustworthiness goal (trust)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 9, 10, 11, 12, 13, 14],
        },
      ],
      note: "ws_2026_6.pdf: Transparency builds trust while persuasion can erode it (p.9-11). Not reached by CF according to p.12-14 table.",
    },
    {
      id: "persuasiveness",
      name: "Persuasiveness",
      summary: "The explanation tries to change what the user decides to buy.",
      technical: "Persuasiveness goal (persuasion)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 9, 10, 11, 12, 13, 14, 21, 22, 24],
        },
      ],
      note: "ws_2026_6.pdf: CF reaches it via recommendations (p.12-14); CF explanations persuade (p.21); Herlocker et al. found explanations persuaded without improving effectiveness (p.22).",
    },
    {
      id: "effectiveness",
      name: "Effectiveness",
      summary: "The explanation helps users make better decisions.",
      technical: "Effectiveness goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 12, 13, 14, 22],
        },
      ],
      note: "ws_2026_6.pdf: CF reaches it only as a side effect (p.12-14).",
    },
    {
      id: "efficiency",
      name: "Efficiency",
      summary:
        "The explanation cuts the time or mental effort a user needs to decide.",
      technical: "Efficiency goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 12, 13, 14],
        },
      ],
      note: "ws_2026_6.pdf: CF reaches it by reducing the number of recommendations (p.12-14).",
    },
    {
      id: "satisfaction",
      name: "Satisfaction",
      summary:
        "The explanation makes the whole experience of using the recommender more pleasant.",
      technical: "Satisfaction goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 12, 13, 14],
        },
      ],
      note: "ws_2026_6.pdf: The CF table entry reads 'no intentionally'.",
    },
    {
      id: "relevance",
      name: "Relevance",
      summary:
        "The explanation tells the user why the system needs more information from them.",
      technical: "Relevance goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8],
        },
      ],
      note: "ws_2026_6.pdf: Absent from the collaborative-approach table on p.12-14. Closely related to the 'Why' question of constraint-based recommenders (p.16), though the deck does not link them explicitly.",
    },
    {
      id: "comprehensibility",
      name: "Comprehensibility",
      summary:
        "The explanation connects the system's concepts to what the user already knows.",
      technical: "Comprehensibility goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 12, 13, 14],
        },
      ],
      note: "ws_2026_6.pdf: Not reached by CF according to p.12-14 table.",
    },
    {
      id: "education",
      name: "Education",
      summary:
        "The explanation teaches users about the product domain so they can rethink what they want.",
      technical: "Education goal",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [8, 12, 13, 14],
        },
      ],
      note: "ws_2026_6.pdf: Not reached by CF according to p.12-14 table.",
    },
    {
      id: "goal-interactions",
      name: "Interactions between explanation goals",
      summary:
        "Explanation goals affect each other, so designers must choose which goals to serve and check the effect on the others.",
      technical:
        "Goals affect each other (transparency builds trust, persuasion can erode it); best practice: which goals should explanations serve, what are their effects on all other goals; one explanation can serve several goals at once",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [9, 10, 11, 24],
        },
      ],
      note: "ws_2026_6.pdf: Pages 9-11 have identical extracted text (incremental build of one slide).",
    },
    {
      id: "context-sensitive-explanations",
      name: "Explanations are context-sensitive",
      summary:
        "A good explanation depends on what is explained, the goals of both sides, what the receiver knows, and the conversation so far.",
      technical:
        "Explanations are Context-Sensitive: what is being explained, goals of sender and receiver, a model of the receiver, current state of the conversation",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [9, 10, 11],
        },
      ],
    },
    {
      id: "explanations-grounded-in-algorithms",
      name: "Explanations depend on the algorithm",
      summary:
        "What a system can explain depends on how it recommends; traceable reasoning allows logical arguments, otherwise it can point to past success.",
      technical:
        "Explanations Are Grounded in Algorithms: traceable conclusion gives a logical argument; otherwise point to past track record",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [12, 13, 14, 24],
        },
      ],
    },
    {
      id: "cf-explanations",
      name: "Explanations in collaborative filtering",
      summary:
        "Collaborative filtering explains its word-of-mouth process: where ratings came from, who the similar users are, and how much they agree.",
      technical:
        "CF explains its word-of-mouth process: ratings (explicit or inferred, influence, variance), neighbours (who they are), combining ratings (how many neighbours rated, rating variance as reliability); goal coverage table for the collaborative approach",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [12, 13, 14, 21],
        },
      ],
      note: "ws_2026_6.pdf: Table on p.12-14 (identical extracted text across the three pages): Transparency via computation of the prediction; Validity no; Trustworthiness no; Persuasiveness via recommendations; Effectiveness as a side effect; Efficiency by reducing the number of recommendations; Satisfaction no intentionally; Comprehensibility no; Education no. Column alignment confirmed with raw/table text extraction.",
    },
    {
      id: "explanation-interface-design",
      name: "Explanation interface design",
      summary:
        "How an explanation is shown matters: too much detail or a poor interface can confuse users and do worse than no explanation.",
      technical:
        "Choosing the right level of detail (showing the actual algorithm confuses users); badly designed interfaces or too much information do worse than no explanation; explanation interfaces need careful design",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [21, 22, 24],
        },
      ],
    },
    {
      id: "herlocker-cf-explanation-study",
      name: "Herlocker et al. CF explanation study",
      summary:
        "A MovieLens study of 21 explanation interfaces found a histogram of neighbours' ratings worked best, and explanations persuaded without improving decisions.",
      technical:
        "Herlocker et al. (2000), 21 explanation UIs for MovieLens: histogram of neighbours' ratings best, past-accuracy statements second, content-based arguments did well, critics/authorities did not help, persuasion without improved effectiveness",
      type: "other",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [22],
        },
      ],
    },
    {
      id: "constraint-based-explanations",
      name: "Explanations in constraint-based recommenders",
      summary:
        "Rule-based systems can explain recommendations by showing which rules link the chosen options to the user's wishes.",
      technical:
        "Explanations in constraint-based recommenders; car configuration example: packages (business, recreation), configuration (GSM radio, sensor, video, coupling device), functions (free-hand communication, easy parking, towing) linked by constraints",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [16, 17, 18, 19],
        },
      ],
      note: "ws_2026_6.pdf: Page 16 contains a constraint network figure (packages, configuration, functions with constraints C_b,g, C_g,f, C_b,r,s, C_v,s,e, C_r,v, C_r,c, C_c,t) from Jannach et al. 2011, read from the embedded image. Page 18 example explanation: towing supported by coupling device in recreation package; hands-free by GSM radio in business package; easy parking by video camera in recreation package.",
    },
    {
      id: "why-and-how-questions",
      name: "Why and How questions",
      summary:
        "Two classic questions explanations answer: why the system needs some information, and why a proposed solution is good for the user.",
      technical:
        "Why: why does the system need this piece of information from me? How: why is this proposed solution good for me?",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_6",
          pages: [16, 20],
        },
      ],
      note: "ws_2026_6.pdf: Page 20 applies Why-questions to case-based recommenders.",
    },
    {
      id: "explaining-unsatisfiable-requests",
      name: "Explaining unsatisfiable requests",
      summary:
        "When no product fits all wishes, the system names the conflicting or unmet requirements and suggests the smallest changes that would work.",
      technical:
        "Unsatisfiable customer request inconsistent with constraints (towing -> recreation package, recreation package -> not sensors); relax the request; case-based: name violated requirements and suggest minimal changes producing matches",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [19, 20],
        },
      ],
      note: "ws_2026_6.pdf: Constraint arrows and negation on p.19 were extracted as unreadable glyphs; reconstructed as implication and negation from context.",
    },
    {
      id: "case-based-explanations",
      name: "Explanations in case-based recommenders",
      summary:
        "Case-based systems explain by comparing a product with the user's requirements: which are met, by how much, and which mattered most.",
      technical:
        "Case-based recommenders: Why-questions answered by comparing product with requirements; how far each value exceeds or falls short; which attributes were weighted most heavily",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [20],
        },
      ],
      note: "ws_2026_6.pdf: Page 20 includes an image of a digital camera catalogue (p1-p8 with price, mpix, opt-zoom, LCD-size, movies, sound, waterproof), read from the embedded image.",
    },
    {
      id: "preferences-shaped-by-explanations",
      name: "Explanations shape preferences",
      summary:
        "Because customers' preferences are not fixed, explanations can change what they want, for better decisions or for manipulation.",
      technical:
        "Customers' preferences are not stable, so explanations can shape what they want; can support good decisions or be misused to push buyers toward what benefits only the seller",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_6",
          pages: [24],
        },
      ],
      inferred: true,
      note: "ws_2026_6.pdf: Appears only on the conclusions slide; core assigned because of the summary-slide rule.",
    },
    {
      id: "shilling-attack",
      name: "Shilling attack",
      summary:
        "Attackers create many fake user accounts that submit ratings in order to steer what a recommender suggests.",
      technical:
        "Shilling attack: injection of many fake user profiles (called shills) into an open rating platform to modify ratings",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [4, 5, 6],
        },
      ],
    },
    {
      id: "push-attack",
      name: "Push attack",
      summary:
        "A fake-rating attack that makes a chosen item look better so that it gets recommended more often.",
      technical:
        "Push attack: inflates an item's ratings; target item gets the maximum rating r_max; successful push gives positive prediction shift",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [4, 7, 9, 18],
        },
      ],
    },
    {
      id: "nuke-attack",
      name: "Nuke attack",
      summary:
        "A fake-rating attack that makes a competitor's item look worse so that it gets recommended less often.",
      technical:
        "Nuke attack: lowers an item's ratings; target item gets the minimum rating r_min; successful nuke gives negative prediction shift; nuke attacks are easier to carry out than push attacks",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [4, 7, 9, 18],
        },
      ],
    },
    {
      id: "attack-efficiency-and-knowledge",
      name: "Attack efficiency and knowledge",
      summary:
        "Attacks are compared by how few fake accounts they need and by how much the attacker must know about existing ratings.",
      technical:
        "Shilling attack properties: Efficiency (how few fake profiles are needed; efficient attacks are harder to detect) and Knowledge (low-knowledge vs high-knowledge attacks about the rating distribution)",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [5, 9],
        },
      ],
    },
    {
      id: "naive-attack",
      name: "Naive attack",
      summary:
        "A crude attack where fake accounts rate only the target item; it is easy to spot and barely affects neighbour-based methods.",
      technical:
        "Naive attack: fake profiles rate only the target item; easy to spot, barely affect neighborhood methods",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [5],
        },
      ],
      note: "ws_2026_7.pdf: Example is an embedded image (extracted and read): real users John, Sayani, Mary, Alice, Bob, Carol on items 1-5, plus Fake-1..Fake-5 that rate only item 3 (6 or 7).",
    },
    {
      id: "complex-attack",
      name: "Complex (correlation-copying) attack",
      summary:
        "Fake accounts copy realistic rating patterns so they look similar to real users, letting a few of them shift predictions a lot.",
      technical:
        "Complex attack: fake profiles copy real correlations between items, become close neighbors of real users and modify neighborhoods used for rating prediction",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [6],
        },
      ],
      note: "ws_2026_7.pdf: Example is an embedded image (extracted and read): same real users as p5, but Fake-1..Fake-5 now rate all five items, with 6 or 7 on item 3.",
    },
    {
      id: "algorithm-vulnerability",
      name: "Vulnerability depends on the base algorithm",
      summary:
        "Some recommendation methods are easier to fool than others: user-based ones most, item-based and model-based ones less, knowledge-based hybrids least.",
      technical:
        "User-based CF much easier to attack than item-based CF (item-based predicts from the target user's own ratings); model-based methods (clustering, PCA, LSA, association rules) generally more robust; hybrids using external domain knowledge even more robust",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [6, 9, 10],
        },
      ],
    },
    {
      id: "filler-items",
      name: "Filler items and target item",
      summary:
        "Fake profiles also rate other items, called fillers, to look realistic, while giving the attacked item the highest or lowest rating.",
      technical:
        "Filler items (other rated items in a fake profile); target item rated r_max (push) or r_min (nuke)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [7, 9],
        },
      ],
    },
    {
      id: "prediction-shift",
      name: "Prediction shift",
      summary:
        "How much, on average, an attack changes the predicted rating of the targeted item for test users.",
      technical:
        "Prediction shift (Δ): average change in predicted rating for the target items across test users; positive for successful push, negative for successful nuke",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [7],
        },
      ],
      inferred: true,
      note: "ws_2026_7.pdf: Single slide; rated core because it is one of only two impact measures taught. The Δ symbol is missing from plain-text extraction and was recovered from the PDF content stream (math font glyph code 1).",
    },
    {
      id: "hit-ratio",
      name: "Hit-ratio",
      summary:
        "The share of users who find the targeted item in their top-k list of recommendations.",
      technical:
        "Hit-ratio: fraction of users who get the target item in their top-k list; closer to user experience; plotted before and after the attack against recommendation-list length",
      type: "metric",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [7],
        },
      ],
      inferred: true,
      note: "ws_2026_7.pdf: Single slide; rated core because it is one of only two impact measures taught.",
    },
    {
      id: "random-attack",
      name: "Random attack",
      summary:
        "Fake accounts give filler items random ratings around the overall average rating; cheap but weak.",
      technical:
        "Random attack: fillers rated with random values around the global mean rating; knowledge needed: low; best suited for: weak overall",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9],
        },
      ],
    },
    {
      id: "average-attack",
      name: "Average attack",
      summary:
        "Each filler item gets its own average rating, which makes fake accounts look realistic but requires knowing those averages.",
      technical:
        "Average attack: each filler gets that item's own mean rating; knowledge needed: high (per-item means); best suited for user-based CF; association rules are robust to it under 15% attack size",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9, 17],
        },
      ],
    },
    {
      id: "bandwagon-attack",
      name: "Bandwagon attack",
      summary:
        "Fake accounts give top ratings to widely liked popular items and random ratings to other fillers.",
      technical:
        "Bandwagon attack: widely liked popular items get r_max, other fillers random; knowledge needed: low (popularity is public); user-based CF, nearly as good as average attack",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9],
        },
      ],
    },
    {
      id: "popular-attack",
      name: "Popular attack",
      summary:
        "Popular items get the lowest or near-lowest rating depending on their average, which widens the gap to the target item.",
      technical:
        "Popular attack: popular items get r_min or r_min + 1 depending on their average; knowledge needed: medium; push (can be adapted to nuke)",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9],
        },
      ],
    },
    {
      id: "love-hate-attack",
      name: "Love/Hate attack",
      summary:
        "The target item gets the lowest rating and every filler gets the highest; very cheap, but only works against user-based methods.",
      technical:
        "Love/Hate attack: target gets r_min, all fillers get r_max; knowledge needed: very low; nuke, user-based only, useless against item-based",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9],
        },
      ],
    },
    {
      id: "reverse-bandwagon-attack",
      name: "Reverse bandwagon attack",
      summary:
        "Widely disliked items get low ratings together with the target item, dragging the target down.",
      technical:
        "Reverse bandwagon attack: widely disliked items get low ratings along with the target; knowledge needed: low; nuke against item-based CF",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9],
        },
      ],
    },
    {
      id: "probe-attack",
      name: "Probe attack",
      summary:
        "The attacker asks the recommender questions using a starter profile to learn realistic ratings for the fake accounts.",
      technical:
        "Probe attack: learns realistic filler ratings by querying the recommender with a seed profile; knowledge needed: medium; less conspicuous attacks",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9],
        },
      ],
    },
    {
      id: "segment-attack",
      name: "Segment attack",
      summary:
        "Fake accounts give top ratings to items in the target's genre and the lowest rating to all other fillers.",
      technical:
        "Segment attack: items in the target's genre get r_max, other fillers r_min; knowledge needed: low (genre is common knowledge); push against item-based CF, also works on user-based; association rules remain vulnerable to it",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [9, 17],
        },
      ],
    },
    {
      id: "favorite-item-attack",
      name: "Favorite item attack",
      summary:
        "An attack aimed at one single user, mainly useful as a theoretical upper limit on what attacks can achieve.",
      technical:
        "Favorite item attack: aimed at a single user; theoretical upper bound on attack success",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [10],
        },
      ],
    },
    {
      id: "popular-page-attack",
      name: "Attacks on implicit feedback (popular page attack)",
      summary:
        "When a system learns from clicks, attackers fake actions, for example bots visiting the target page together with popular pages.",
      technical:
        "Implicit feedback attacks: injection of fake actions (e.g. clicks); popular page attack: crawlers visit the target page together with popular pages",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [10],
        },
      ],
    },
    {
      id: "attack-detection",
      name: "Attack detection",
      summary:
        "Spotting fake accounts by looking for unusual behaviour, either one profile at a time or as suspiciously similar groups.",
      technical:
        "Attacker profile detection using features that flag unusual behavior; individual vs group detection; relies on fake profiles being very similar to each other and different from real users",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [12, 13, 14, 18],
        },
      ],
    },
    {
      id: "detection-evaluation",
      name: "Evaluating detectors (precision vs recall)",
      summary:
        "Detectors are judged by how many fakes they catch versus how many real users they wrongly remove.",
      technical:
        "Precision/recall trade-off; evaluated with precision and recall, ROC curves, or change in error (MAE) after suspect profiles are removed",
      type: "metric",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [12],
        },
      ],
    },
    {
      id: "supervised-vs-unsupervised-detection",
      name: "Supervised vs unsupervised detection",
      summary:
        "Detectors either follow hand-made rules or learn from examples of known attacks; learned ones work better but need labelled examples.",
      technical:
        "Unsupervised (heuristic rules) vs supervised (classifiers trained on known attacks); supervised versions add WDMA, WDA, a modified similarity measure and model-specific features; among kNN, C4.5 and SVM classifiers, SVM performed best",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [12, 13],
        },
      ],
      note: "ws_2026_7.pdf: WDMA and WDA are named but not defined on the slide.",
    },
    {
      id: "npd-feature",
      name: "NPD",
      summary:
        "Measures how many of the system's predictions change when one particular user is removed.",
      technical: "NPD: how many predictions change when the user is removed",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [13],
        },
      ],
      note: "ws_2026_7.pdf: Abbreviation is not expanded on the slide.",
    },
    {
      id: "dd-feature",
      name: "DD",
      summary:
        "Measures how much a user's ratings disagree, on average, with each item's typical rating.",
      technical: "DD: the user's average disagreement with item means",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [13],
        },
      ],
      note: "ws_2026_7.pdf: Abbreviation is not expanded on the slide.",
    },
    {
      id: "rdma-feature",
      name: "RDMA",
      summary: "Like DD, but disagreements on rarely rated items count more.",
      technical:
        "RDMA: like DD, weighted by inverse item frequency so rare items count more",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [13],
        },
      ],
      note: "ws_2026_7.pdf: Abbreviation is not expanded on the slide.",
    },
    {
      id: "rating-standard-deviation-feature",
      name: "Rating standard deviation",
      summary:
        "Fake accounts tend to have little variety in their ratings because their filler ratings repeat the same values.",
      technical:
        "Standard deviation of the user's ratings: low for fake profiles because fillers repeat the same values",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [13],
        },
      ],
    },
    {
      id: "sn-feature",
      name: "SN (neighbour similarity)",
      summary:
        "The average similarity of a user to their closest neighbours; coordinated fake accounts score high.",
      technical:
        "SN: average similarity to the top-k neighbors, high for coordinated fakes",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [13],
        },
      ],
      note: "ws_2026_7.pdf: Abbreviation is not expanded on the slide.",
    },
    {
      id: "plsa-clustering-detection",
      name: "PLSA clustering detection",
      summary:
        "Groups users into clusters and flags the most tightly packed cluster as fake.",
      technical:
        "PLSA clustering: the cluster with the smallest Mahalanobis radius (the tightest) is flagged as fake",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [14],
        },
      ],
    },
    {
      id: "pca-attack-detection",
      name: "PCA-based attack detection",
      summary:
        "Breaks users' rating patterns into main components and flags users with very small weights on the least important components.",
      technical:
        "PCA: users with small coefficients in the smallest eigenvectors of the user covariance matrix are flagged",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [14],
        },
      ],
    },
    {
      id: "unrap",
      name: "UnRAP",
      summary:
        "First finds the item most likely under attack using a score borrowed from biclustering, then widens the set of suspected fake users.",
      technical:
        "UnRAP: uses an H_v-score adapted from biclustering to find the target item, then widens the set of suspected users",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [14],
        },
      ],
    },
    {
      id: "online-attack-detection",
      name: "Online detection at recommendation time",
      summary:
        "When recommending, split a user's neighbours into two groups and drop the suspicious group if they strongly disagree about the target item.",
      technical:
        "Online detection: active user's neighborhood split into two clusters; if the target item's average rating differs a lot, the cluster with lower variance is removed; detects attacks and produces recommendations",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [14, 16],
        },
      ],
    },
    {
      id: "captcha-defense",
      name: "CAPTCHAs",
      summary:
        "Requiring a human check at sign-up makes it expensive to create the thousands of fake accounts an attack needs.",
      technical: "CAPTCHAs make injecting thousands of fake profiles expensive",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [16],
        },
      ],
      note: "ws_2026_7.pdf: The slide sentence 'Attacks often require fake profiles equal to 3–5' is cut off in the PDF itself (no unit or continuation exists in the content stream).",
    },
    {
      id: "social-trust-influence-limiter",
      name: "Social trust and influence limiter",
      summary:
        "Real users rarely choose to trust fake accounts, so each user's influence can be weighted by a reputation score.",
      technical:
        "Social trust; influence limiter weights each user by a reputation score",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [16],
        },
      ],
    },
    {
      id: "cluster-based-neighborhood-defense",
      name: "Clustering in neighbourhood methods",
      summary:
        "Recommending from averaged group profiles traps fake accounts in one group, which limits their influence.",
      technical:
        "Clustering in neighborhood methods: recommendations from aggregated cluster profiles; fake profiles end up in one cluster",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [16],
        },
      ],
    },
    {
      id: "association-rules-robustness",
      name: "Association rules as a robust recommender",
      summary:
        "Recommenders built on 'people who liked X also liked Y' rules resist average attacks below 15% attack size, but not segment attacks.",
      technical:
        "Association rules: model-based, robust to average attacks under 15% attack size, still vulnerable to segment attacks",
      type: "method",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [10, 17],
        },
      ],
    },
    {
      id: "robust-matrix-factorization",
      name: "Robust matrix factorization",
      summary:
        "A matrix factorization variant that limits how much very large errors can pull the model, so outlying fake ratings cannot dominate.",
      technical:
        "Robust matrix factorization: errors larger than a threshold Δ are damped; in the gradient updates |e_ij| is capped at Δ; only works when fake profiles are a small fraction of the data",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [17],
        },
      ],
      note: "ws_2026_7.pdf: The threshold symbol Δ is missing from plain-text extraction and was recovered from the PDF content stream (same math glyph as prediction shift).",
    },
    {
      id: "robust-regression",
      name: "Robust regression",
      summary:
        "Named by the slides as a direction for future research on making recommenders resistant to attacks.",
      technical: "Robust regression (suggested future research direction)",
      type: "other",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_7",
          pages: [17],
        },
      ],
    },
    {
      id: "attack-defense-arms-race",
      name: "Attack and defence arms race",
      summary:
        "Protecting recommenders never ends: attackers keep inventing new tricks, such as hiding attacks or targeting the detection rules themselves.",
      technical:
        "Defending recommender systems is an ongoing arms race (attack obfuscation, targeting detection criteria)",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_7",
          pages: [18],
        },
      ],
    },
    {
      id: "ir-analogy",
      name: "Links between recommenders and information retrieval",
      summary:
        "Ideas from search engines carry over: items behave like words in documents, so tricks like idf and TF-IDF suggest solutions.",
      technical:
        "Links from Recommender Systems to IR: items behave like tokens in documents; idf analogy gives inverse user frequency; comparison to TF-IDF / one-hot encoding in retrieval",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [4, 5, 7],
        },
      ],
    },
    {
      id: "item-popularity-long-tail",
      name: "Item popularity (short head and long tail)",
      summary:
        "A few items get most of the interactions while most items get almost none; in the example the top 20% get 83%.",
      technical:
        "Item popularity: short head (top 20% of items) vs long tail (remaining 80%); concentration of interactions, Gini = 0.79",
      type: "data",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_8",
          pages: [4],
        },
      ],
      note: "ws_2026_8.pdf: Chart is an embedded image (extracted and read): (a) item popularity by rank, head covers 83% of all interactions; (b) cumulative share curve, observed Gini 0.79 vs uniform popularity.",
    },
    {
      id: "inverse-user-frequency",
      name: "Inverse user frequency",
      summary:
        "Gives items rated by few users more weight, the same way search engines give rare words more weight.",
      technical:
        "Inverse user frequency (analogy to idf): w_j = log(m / m_j), with m users and m_j users rating item j",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [5],
        },
      ],
    },
    {
      id: "iuf-weighted-user-similarity",
      name: "User similarity weighted by inverse user frequency",
      summary:
        "Compares two users' ratings, counting agreement on rarely rated items more than agreement on popular ones.",
      technical:
        "Similar Users with Inverse User Frequency: sim(u,v) = Σ_{i∈I_uv} w_i·(r_u,i − r̄_u)(r_v,i − r̄_v) / ( sqrt(Σ_{i∈I_uv} w_i·(r_u,i − r̄_u)²) · sqrt(Σ_{i∈I_uv} w_i·(r_v,i − r̄_v)²) )",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [5],
        },
      ],
      note: "ws_2026_8.pdf: Square-root signs and Σ are drawn with math-font glyphs not shown in plain-text extraction; confirmed from the PDF content stream. The slide does not call it Pearson correlation.",
    },
    {
      id: "offline-online-phases",
      name: "Offline and online phases of neighbourhood methods",
      summary:
        "Similarities and neighbour groups are computed ahead of time, then used quickly to make predictions when needed.",
      technical:
        "Offline phase (training): user-user or item-item similarities and peer groups computed and prestored; Online phase (prediction): similarities and neighbourhoods leveraged to predict",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [6, 7],
        },
      ],
    },
    {
      id: "neighborhood-scalability",
      name: "Computational cost of neighbourhood methods",
      summary:
        "Precomputing similarities between all users takes time and memory that grow with the square of the number of users.",
      technical:
        "Offline phase of user-based method requires at least O(m²) time and space; m may be tens of millions; online phase is efficient",
      type: "concept",
      importance: "supporting",
      sources: [
        {
          document: "ws_2026_8",
          pages: [7],
        },
      ],
    },
    {
      id: "rrt-user-similarity",
      name: "R·Rᵀ contains all user similarities",
      summary:
        "Multiplying the rating table by its flipped version gives a table of similarity scores for every pair of users.",
      technical:
        "R contains all similarities: entries of RRᵀ are similarities between users u1 and u2; dummy example R with rows u1 = (1, 4), u2 = (3, 2) over items i1, i2",
      type: "concept",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [8, 9],
        },
      ],
      note: "ws_2026_8.pdf: Transpose marks are math glyphs not shown in plain-text extraction; confirmed from the PDF content stream.",
    },
    {
      id: "pca",
      name: "Principal Component Analysis (PCA)",
      summary:
        "Finds a few main directions of variation among users so each user's sparse ratings become a short, fully filled vector.",
      technical:
        "PCA: subtract each item's mean over all users from R, then RRᵀ is the user covariance matrix; approximate it with PCA giving an m × d matrix with d ≪ n",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [10],
        },
      ],
      inferred: true,
      note: "ws_2026_8.pdf: Single slide; rated core because it is one of the two dense-representation techniques forming the deck's main storyline.",
    },
    {
      id: "svd",
      name: "Singular Value Decomposition (SVD)",
      summary:
        "Splits the rating table exactly into three simpler tables: user patterns, item patterns and the strength of each pattern.",
      technical:
        "SVD: R = QΣPᵀ; Q (m × m) columns are orthonormal eigenvectors of RRᵀ; P (n × n) columns are orthonormal eigenvectors of RᵀR; Σ (m × n) diagonal with square roots of nonzero eigenvalues of RᵀR, the singular values of R",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [11],
        },
      ],
      note: "ws_2026_8.pdf: Σ and transpose marks are math glyphs not shown in plain-text extraction; confirmed from the PDF content stream.",
    },
    {
      id: "truncated-svd",
      name: "Truncated SVD",
      summary:
        "Keeps only the strongest few patterns of the SVD, giving the best small approximation of the rating table and removing sparsity.",
      technical:
        "Truncated SVD: R = Q_d Σ_d P_dᵀ with Q_d (m × d), Σ_d (d × d), P_d (n × d) from the d largest eigenvectors/eigenvalues; d ≪ min(m, n); Q_dΣ_d is the reduced m × d representation in the basis P_d; Q_dΣ_dP_dᵀ is optimal among rank-d factorizations",
      type: "method",
      importance: "core",
      sources: [
        {
          document: "ws_2026_8",
          pages: [12],
        },
      ],
      note: "ws_2026_8.pdf: The slide text says the SVD solution is approximated, but the printed formula uses '='. Math glyphs (Σ, ᵀ, ≪) confirmed from the PDF content stream.",
    },
    {
      id: "implicit-feedback",
      name: "Implicit feedback",
      summary:
        "Signals a user gives without rating anything, such as the recipes they open. The course names it as a data setting and as an attack target.",
      technical:
        "Implicit feedback (e.g. clicks) as opposed to explicit ratings; top-N evaluation with NDCG@K / Recall@K; fake actions as an attack vector",
      type: "data",
      importance: "supporting",
      sources: [
        { document: "ws_2026_2", pages: [31] },
        { document: "ws_2026_7", pages: [10] },
      ],
      inferred: true,
      note: "The decks give examples (clicks) but no definition; the summary's wording is an interpretation.",
    },
  ],
  features: [
    {
      id: "page-home",
      name: "Home: fridge start and catalogue overview",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/page.tsx",
      route: "/",
    },
    {
      id: "page-recipes",
      name: "Browse recipes",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/recipes/page.tsx",
      route: "/recipes",
    },
    {
      id: "page-recipe-detail",
      name: "Recipe and More like this",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/recipes/[id]/page.tsx",
      route: "/recipes/135599",
    },
    {
      id: "page-planner",
      name: "Plan your week",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/planner/page.tsx",
      route: "/planner",
    },
    {
      id: "page-pantry",
      name: "Cook from your fridge",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/pantry/page.tsx",
      route: "/pantry",
    },
    {
      id: "page-group",
      name: "Cook for a group",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/group/page.tsx",
      route: "/group",
    },
    {
      id: "page-compare",
      name: "Compare methods",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/compare/page.tsx",
      route: "/compare",
    },
    {
      id: "page-about",
      name: "How it works",
      kind: "page",
      status: "done",
      path: "web/src/app/about/page.tsx",
      route: "/about",
    },
    {
      id: "page-evaluation",
      name: "How well it works (evaluation)",
      kind: "page",
      status: "planned",
    },
    {
      id: "component-method-select",
      name: "Method picker",
      kind: "component",
      status: "done",
      path: "web/src/components/forms/method-select.tsx",
      route: "/compare",
    },
    {
      id: "component-limits",
      name: "Limits and goals form",
      kind: "component",
      status: "done",
      path: "web/src/features/planning/limits-fields.tsx",
      route: "/planner",
    },
    {
      id: "component-ingredient-picker",
      name: "Ingredient picker",
      kind: "component",
      status: "done",
      path: "web/src/components/forms/ingredient-picker.tsx",
      route: "/pantry",
    },
    {
      id: "component-recommendation-card",
      name: "Suggestion card with reasons",
      kind: "component",
      status: "done",
      path: "web/src/components/recipes/recommendation-card.tsx",
      route: "/planner",
    },
    {
      id: "component-why-it-matches",
      name: "Why it matches (score breakdown)",
      kind: "component",
      status: "done",
      path: "web/src/components/recipes/why-it-matches.tsx",
      route: "/recipes/135599",
    },
    {
      id: "component-match-score",
      name: "Match score (High/Medium/Low)",
      kind: "component",
      status: "done",
      path: "web/src/components/recipes/match-score.tsx",
      route: "/compare",
    },
    {
      id: "component-applied-limits",
      name: "Applied limits chips",
      kind: "component",
      status: "done",
      path: "web/src/components/recipes/applied-limits.tsx",
      route: "/planner",
    },
    {
      id: "component-relaxation-panel",
      name: "Try this change (relaxations)",
      kind: "component",
      status: "done",
      path: "web/src/components/recipes/relaxation-panel.tsx",
      route: "/planner",
    },
    {
      id: "component-shopping-list",
      name: "Shopping list",
      kind: "component",
      status: "done",
      path: "web/src/components/recipes/shopping-list.tsx",
      route: "/planner",
    },
    {
      id: "component-member-rows",
      name: "Group members (exclusions and likes)",
      kind: "component",
      status: "done",
      path: "web/src/features/group/member-rows.tsx",
      route: "/group",
    },
    {
      id: "component-comparison-grid",
      name: "Side-by-side comparison with overlap",
      kind: "component",
      status: "done",
      path: "web/src/features/compare/comparison-grid.tsx",
      route: "/compare",
    },
    {
      id: "component-catalog-charts",
      name: "Catalogue charts",
      kind: "component",
      status: "placeholder",
      path: "web/src/features/overview/catalog-charts.tsx",
      route: "/",
    },
    {
      id: "component-algorithm-cards",
      name: "Method cards",
      kind: "component",
      status: "done",
      path: "web/src/features/about/algorithm-cards.tsx",
      route: "/about#methods",
    },
    {
      id: "component-glossary",
      name: "Glossary and ⓘ tips",
      kind: "component",
      status: "done",
      path: "web/src/features/about/glossary-list.tsx",
      route: "/about#glossary",
    },
    {
      id: "component-data-limitations",
      name: "Data limitations and why no CF",
      kind: "component",
      status: "done",
      path: "web/src/features/about/data-limitations.tsx",
      route: "/about#for-researchers",
    },
    {
      id: "api-stats",
      name: "GET /api/stats",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/stats/route.ts",
      route: "/api/stats",
    },
    {
      id: "api-recipes",
      name: "GET /api/recipes, /api/recipes/{id}",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/recipes/route.ts",
      route: "/api/recipes",
    },
    {
      id: "api-similar",
      name: "GET /api/recipes/{id}/similar",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/recipes/[id]/similar/route.ts",
      route: "/api/recipes/135599/similar",
    },
    {
      id: "api-pantry",
      name: "POST /api/recommendations/pantry",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/recommendations/pantry/route.ts",
    },
    {
      id: "api-constraints",
      name: "POST /api/recommendations/constraints",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/recommendations/constraints/route.ts",
    },
    {
      id: "api-weekly",
      name: "POST /api/plans/weekly",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/plans/weekly/route.ts",
    },
    {
      id: "api-group",
      name: "POST /api/plans/group",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/plans/group/route.ts",
    },
    {
      id: "api-evaluation",
      name: "GET /api/evaluation",
      kind: "api",
      status: "planned",
    },
    {
      id: "provider-constraints",
      name: "Constraint filter",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/constraints.ts",
    },
    {
      id: "provider-relaxation",
      name: "Relaxation search",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/relaxation.ts",
    },
    {
      id: "provider-models",
      name: "Scoring models (KB, CB, hybrid, yardsticks)",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/models.ts",
    },
    {
      id: "provider-features",
      name: "TF-IDF and nutrition features",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/features.ts",
    },
    {
      id: "provider-planners",
      name: "Weekly and group planners",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/planners.ts",
    },
    {
      id: "provider-ml-service",
      name: "Python recommendation service",
      kind: "provider",
      status: "planned",
    },
    {
      id: "provider-evaluation",
      name: "Offline evaluation runner",
      kind: "provider",
      status: "planned",
    },
    {
      id: "provider-sqlite",
      name: "SQLite recipe store (repositories)",
      kind: "provider",
      status: "done",
      path: "web/src/lib/server/data/recipe-repository.ts",
    },
    {
      id: "provider-data-cleaning",
      name: "Data cleaning and import pipeline (Python, one command in eight steps)",
      kind: "provider",
      status: "done",
      path: "data-cleaning/src/recipe_cleaning/clean_and_import.py",
    },
    {
      id: "provider-dataset-import",
      name: "Data set import (Python, cleaned file to SQLite)",
      kind: "provider",
      status: "done",
      path: "data-cleaning/src/recipe_cleaning/importer.py",
    },
    {
      id: "provider-golden-diff",
      name: "Golden diff (Python, explains changed API answers)",
      kind: "provider",
      status: "done",
      path: "data-cleaning/src/recipe_cleaning/golden_diff.py",
    },
    {
      id: "component-fridge-input",
      name: "My fridge input",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/fridge-input.tsx",
      route: "/pantry",
    },
    {
      id: "component-fridge-filters",
      name: "Fridge filters",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/fridge-filters.tsx",
      route: "/pantry",
    },
    {
      id: "component-fridge-results",
      name: "Cook now / Almost there / Shopping needed",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/fridge-results.tsx",
      route: "/pantry",
    },
    {
      id: "component-how-we-picked",
      name: "How we picked these",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/how-we-picked.tsx",
      route: "/pantry",
    },
    {
      id: "component-fridge-no-results",
      name: "No-results relaxation",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/fridge-no-results.tsx",
      route: "/pantry",
    },
    {
      id: "component-fridge-recipe-drawer",
      name: "Recipe drawer with missing items",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/fridge-recipe-drawer.tsx",
      route: "/pantry",
    },
    {
      id: "component-recipe-rating",
      name: "Your rating (1-5 stars) in the recipe drawer",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/recipe-rating.tsx",
      route: "/pantry",
    },
    {
      id: "api-fridge",
      name: "POST /api/fridge/recommendations",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/fridge/recommendations/route.ts",
    },
    {
      id: "api-ingredients",
      name: "GET /api/ingredients",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/ingredients/route.ts",
      route: "/api/ingredients?search=egg",
    },
    {
      id: "api-ingredients-resolve",
      name: "POST /api/ingredients/resolve",
      kind: "api",
      status: "placeholder",
      path: "web/src/app/api/ingredients/resolve/route.ts",
    },
    {
      id: "provider-ingredient-matching",
      name: "Ingredient normalisation and families",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/ingredient-matching.ts",
    },
    {
      id: "provider-fridge-scoring",
      name: "Fridge scoring (cascade)",
      kind: "provider",
      status: "placeholder",
      path: "web/src/lib/server/preview/fridge.ts",
    },
    {
      id: "page-kitchen",
      name: "My kitchen",
      kind: "page",
      status: "placeholder",
      path: "web/src/app/kitchen/page.tsx",
      route: "/kitchen",
    },
    {
      id: "component-role-switcher",
      name: "Role switcher (Admin, User, Guest)",
      kind: "component",
      status: "done",
      path: "web/src/features/roles/role-switcher.tsx",
      route: "/kitchen",
    },
    {
      id: "component-recent-searches",
      name: "Recent search chips",
      kind: "component",
      status: "done",
      path: "web/src/features/fridge/recent-search-chips.tsx",
      route: "/pantry",
    },
    {
      id: "component-save-plan",
      name: "Save weekly plan",
      kind: "component",
      status: "done",
      path: "web/src/features/planner/save-plan.tsx",
      route: "/planner",
    },
    {
      id: "component-guest-save-prompt",
      name: "Guest save prompt",
      kind: "component",
      status: "done",
      path: "web/src/features/roles/guest-save-prompt.tsx",
      route: "/planner",
    },
    {
      id: "provider-user-data-store",
      name: "Saved searches, plans, ratings, preferences and activity log (SQLite)",
      kind: "provider",
      status: "done",
      path: "web/src/lib/server/user-data/sqlite-store.ts",
    },
    {
      id: "api-user-data",
      name: "API: saved data (/api/me)",
      kind: "api",
      status: "done",
      path: "web/src/lib/server/user-data/http.ts",
    },
    {
      id: "provider-knowledge-base",
      name: "Knowledge base tables (ingredient and diet rules in SQLite)",
      kind: "provider",
      status: "done",
      path: "web/src/lib/server/data/knowledge-base.ts",
    },
    {
      id: "provider-ratings-user-profile",
      name: "Personalisation from ratings (Phase 2)",
      kind: "provider",
      status: "planned",
    },
    {
      id: "page-admin",
      name: "Stored data (Admin)",
      kind: "page",
      status: "done",
      path: "web/src/app/admin/page.tsx",
      route: "/admin",
    },
    {
      id: "api-admin",
      name: "API: stored data for Admin (/api/admin)",
      kind: "api",
      status: "done",
      path: "web/src/lib/server/admin/http.ts",
    },
  ],
  mappings: [
    {
      concept: "recommendation-problem",
      feature: "provider-models",
      relation: "implements",
      note: "Each method scores every allowed recipe for your request and returns the best ones.",
    },
    {
      concept: "top-n-recommendation",
      feature: "provider-models",
      relation: "implements",
      note: "Every method returns a ranked top-N list (top 10 by default).",
    },
    {
      concept: "top-n-recommendation",
      feature: "page-pantry",
      relation: "visualises",
      note: "Cook from your fridge shows ranked recipes, best first, grouped by how many ingredients you still need.",
    },
    {
      concept: "similar-users-and-items",
      feature: "page-recipe-detail",
      relation: "implements",
      note: "More like this finds recipes similar to the one you opened (similar items; there are no users to compare).",
      inferred: true,
    },
    {
      concept: "user-item-rating-matrix",
      feature: "component-data-limitations",
      relation: "explains",
      note: "Explains that the data set has no per-user ratings, so there is no user-item matrix to learn from. The app now collects one for its two demo roles.",
    },
    {
      concept: "user-item-rating-matrix",
      feature: "component-recipe-rating",
      relation: "implements",
      note: "Each star rating a role gives is one entry r(u,i) of the matrix; with two demo roles the matrix has two rows.",
      inferred: true,
    },
    {
      concept: "user-item-rating-matrix",
      feature: "provider-user-data-store",
      relation: "implements",
      note: "app_recipe_ratings stores the matrix as (user, recipe, stars) rows, one per role and recipe.",
      inferred: true,
    },
    {
      concept: "mean-tfidf-user-profile",
      feature: "provider-ratings-user-profile",
      relation: "implements",
      note: "Planned: a role's profile is the rating-weighted average of the TF-IDF vectors of its rated recipes, centred on the role's mean so disliked recipes push the profile away. The deck averages liked recipes only.",
      inferred: true,
    },
    {
      concept: "cold-start",
      feature: "provider-ratings-user-profile",
      relation: "implements",
      note: "Planned: with fewer than 3 ratings, or all ratings equal, there is no profile and the ranking stays as today.",
      inferred: true,
    },
    {
      concept: "user-based-cf",
      feature: "component-data-limitations",
      relation: "explains",
      note: "Why there are no “people like you” suggestions: no users to compare.",
    },
    {
      concept: "item-based-cf",
      feature: "component-data-limitations",
      relation: "explains",
      note: "Item-to-item neighbours on ratings need per-user ratings, which the data lacks.",
    },
    {
      concept: "content-based-recommendation",
      feature: "provider-models",
      relation: "implements",
      note: "Closest match ranks recipes by their ingredients, description, dish type and nutrition.",
    },
    {
      concept: "content-based-recommendation",
      feature: "page-pantry",
      relation: "visualises",
      note: "Cook from your fridge matches your ingredients against each recipe's.",
    },
    {
      concept: "content-based-recommendation",
      feature: "page-recipe-detail",
      relation: "visualises",
      note: "More like this ranks recipes by similarity to the opened recipe.",
    },
    {
      concept: "content-based-pipeline",
      feature: "provider-features",
      relation: "implements",
      note: "Recipes are turned into feature vectors once; requests are scored against them.",
    },
    {
      concept: "item-feature-representation",
      feature: "provider-features",
      relation: "implements",
      note: "Each recipe is represented by ingredient and description TF-IDF vectors and a nutrition vector.",
    },
    {
      concept: "item-feature-representation",
      feature: "provider-sqlite",
      relation: "implements",
      note: "Each recipe is stored with its nutrition per 100 g, cooking time, steps, servings and linked ingredient list.",
    },
    {
      concept: "feature-engineering",
      feature: "provider-dataset-import",
      relation: "implements",
      note: "The import derives the dish type from the recipe name, because the source category column is always 'Recipes'.",
    },
    {
      concept: "feature-engineering",
      feature: "provider-data-cleaning",
      relation: "implements",
      note: "Before the import, ingredient names are merged into one canonical name each (spelling, plural and reviewed synonyms), so ingredient features compare like with like.",
      inferred: true,
    },
    {
      concept: "evaluation-validity-criteria",
      feature: "provider-golden-diff",
      relation: "evaluates",
      note: "After a data change, the golden diff compares 559 recorded API answers and 728 preview recipes value by value, and accepts a change only when a cleaning rule or an ingredient merge in the same answer explains it; the snapshots are replaced only after a person approves the report.",
      inferred: true,
    },
    {
      concept: "feature-engineering",
      feature: "component-data-limitations",
      relation: "explains",
      note: "Dish types are derived from recipe names with keyword rules because the source category is constant.",
    },
    {
      concept: "nutritional-value-vector",
      feature: "provider-features",
      relation: "implements",
      note: "Kcal, protein, carbs and fat per 100 g form a nutrition vector for similarity.",
    },
    {
      concept: "nutritional-value-vector",
      feature: "page-recipe-detail",
      relation: "visualises",
      note: "The recipe page shows nutrition per 100 g and per portion.",
    },
    {
      concept: "nutrition-normalisation",
      feature: "provider-features",
      relation: "implements",
      note: "Each nutrient is scaled to [0, 1] before distances are computed.",
    },
    {
      concept: "cosine-similarity",
      feature: "provider-features",
      relation: "implements",
      note: "Ingredient and description vectors are compared with cosine similarity.",
    },
    {
      concept: "tf-idf",
      feature: "provider-features",
      relation: "implements",
      note: "Ingredients and description words are weighted by TF-IDF, so rare shared ingredients count more.",
    },
    {
      concept: "tf-idf",
      feature: "component-algorithm-cards",
      relation: "explains",
      note: "The “Similar ingredient mix” card explains that rare ingredients count more than common ones.",
    },
    {
      concept: "dice-coefficient",
      feature: "provider-models",
      relation: "implements",
      note: "Closest match scores pantry recipes with Dice overlap of the two ingredient sets.",
    },
    {
      concept: "dice-coefficient",
      feature: "component-why-it-matches",
      relation: "visualises",
      note: "Why it matches shows the share of your ingredients used, the share of the recipe you have, and their balance.",
    },
    {
      concept: "cold-start",
      feature: "page-planner",
      relation: "implements",
      note: "No history is needed: suggestions come from the limits you state, the knowledge-based answer to cold start.",
      inferred: true,
    },
    {
      concept: "cold-start",
      feature: "page-pantry",
      relation: "implements",
      note: "Works for a first-time visitor: only the ingredients you type are used.",
      inferred: true,
    },
    {
      concept: "mean-tfidf-user-profile",
      feature: "provider-planners",
      relation: "implements",
      note: "A group member's liked recipe acts as a one-item profile that recipes are compared against.",
      inferred: true,
    },
    {
      concept: "knowledge-based-recommendation",
      feature: "provider-models",
      relation: "implements",
      note: "Fits your limits filters by your stated needs and ranks by utility.",
    },
    {
      concept: "knowledge-based-recommendation",
      feature: "page-planner",
      relation: "visualises",
      note: "Plan your week is built on the knowledge-based method.",
    },
    {
      concept: "user-needs-and-domain-knowledge",
      feature: "component-limits",
      relation: "implements",
      note: "You state needs (time, calories, protein, exclusions, dish types); domain rules turn them into filters.",
    },
    {
      concept: "constraint-based-recommender",
      feature: "provider-constraints",
      relation: "implements",
      note: "Every limit is a constraint; only recipes meeting all of them are kept.",
    },
    {
      concept: "constraint-based-recommender",
      feature: "component-applied-limits",
      relation: "visualises",
      note: "The chips above the results show every constraint in plain words.",
    },
    {
      concept: "maut",
      feature: "provider-models",
      relation: "implements",
      note: "Recipes are ranked by a weighted sum of utilities: nearer to your nutrient goals and shorter time score higher.",
    },
    {
      concept: "maut",
      feature: "component-why-it-matches",
      relation: "visualises",
      note: "Why it matches shows each utility part of the score.",
    },
    {
      concept: "constraint-relaxation",
      feature: "provider-relaxation",
      relation: "implements",
      note: "When too few recipes fit, the smallest sets of limits to loosen are searched and ranked.",
    },
    {
      concept: "constraint-relaxation",
      feature: "component-relaxation-panel",
      relation: "visualises",
      note: "Try this change lists the smallest changes and applies one with a click.",
    },
    {
      concept: "quickxplain-fastdiag",
      feature: "provider-relaxation",
      relation: "implements",
      note: "Finds minimal sets of conflicting limits, but by exhaustive search over small sets rather than QuickXPlain/FastDiag.",
      inferred: true,
    },
    {
      concept: "case-based-recommender",
      feature: "page-recipe-detail",
      relation: "implements",
      note: "More like this retrieves the recipes most similar to a given case (the opened recipe).",
      inferred: true,
    },
    {
      concept: "attribute-similarity",
      feature: "provider-features",
      relation: "implements",
      note: "Similarity is a weighted sum of per-attribute similarities (ingredients 0.5, description 0.2, dish type 0.1, nutrition 0.2).",
    },
    {
      concept: "knowledge-based-interaction-flow",
      feature: "page-planner",
      relation: "implements",
      note: "State your limits → see meals that fit → get relaxation suggestions → apply one.",
    },
    {
      concept: "requirement-elicitation",
      feature: "component-limits",
      relation: "implements",
      note: "The limits form and starting points collect the requirements.",
    },
    {
      concept: "explainability",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "Every suggestion lists why it was chosen.",
    },
    {
      concept: "hybrid-recommender",
      feature: "provider-models",
      relation: "implements",
      note: "Closest match + ratings blends the content score with the average rating.",
    },
    {
      concept: "burke-hybrid-taxonomy",
      feature: "component-algorithm-cards",
      relation: "explains",
      note: "The hybrid card's technical detail names its design: cascade, then weighted.",
    },
    {
      concept: "weighted-hybrid",
      feature: "provider-models",
      relation: "implements",
      note: "Hybrid score = 0.9 × content score + 0.1 × rating.",
    },
    {
      concept: "parallel-hybrid-design",
      feature: "provider-models",
      relation: "implements",
      note: "The content scorer and the rating signal run side by side and are combined.",
      inferred: true,
    },
    {
      concept: "cascade-hybrid",
      feature: "provider-models",
      relation: "implements",
      note: "Your limits filter the catalogue first; the content score then ranks what is left.",
    },
    {
      concept: "cascade-hybrid",
      feature: "provider-planners",
      relation: "implements",
      note: "The group planner filters by everyone's exclusions, then ranks by members' preferences.",
    },
    {
      concept: "sequential-hybrid-design",
      feature: "provider-planners",
      relation: "implements",
      note: "The knowledge-based filter feeds the content-based ranking.",
      inferred: true,
    },
    {
      concept: "kinds-of-explanation",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "Reasons are functional for limits and causal for shared ingredients.",
    },
    {
      concept: "functional-explanation",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "“Meets all 4 of your limits”: explains by the requirement the suggestion fulfils.",
    },
    {
      concept: "causal-explanation",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "“Uses 3 of your 4 ingredients”: explains by what caused the match.",
    },
    {
      concept: "transparency",
      feature: "component-why-it-matches",
      relation: "implements",
      note: "Why it matches shows how the score is made up.",
    },
    {
      concept: "effectiveness",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "“You still need …” helps you judge whether the recipe suits you.",
      inferred: true,
    },
    {
      concept: "comprehensibility",
      feature: "component-glossary",
      relation: "implements",
      note: "Plain labels with ⓘ tips and a glossary that gives the technical term.",
    },
    {
      concept: "education",
      feature: "page-about",
      relation: "explains",
      note: "How it works explains each method and the data's limits.",
    },
    {
      concept: "explanations-grounded-in-algorithms",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "Each method writes its own reasons from the values it used to rank.",
    },
    {
      concept: "explanation-interface-design",
      feature: "component-why-it-matches",
      relation: "implements",
      note: "Short reasons first; details folded into “Why it matches” (progressive disclosure).",
      inferred: true,
    },
    {
      concept: "constraint-based-explanations",
      feature: "component-applied-limits",
      relation: "implements",
      note: "The limits in force are always shown in plain words.",
    },
    {
      concept: "constraint-based-explanations",
      feature: "component-recommendation-card",
      relation: "implements",
      note: "Each knowledge-based suggestion states which limits it meets and its goal values.",
    },
    {
      concept: "why-and-how-questions",
      feature: "component-why-it-matches",
      relation: "implements",
      note: "“Why it matches” answers why this recipe was suggested.",
      inferred: true,
    },
    {
      concept: "explaining-unsatisfiable-requests",
      feature: "component-relaxation-panel",
      relation: "implements",
      note: "When nothing fits, the app says so and names the smallest changes that would help.",
    },
    {
      concept: "case-based-explanations",
      feature: "page-recipe-detail",
      relation: "implements",
      note: "More like this explains with what a recipe shares with the opened one (“Shares 8 ingredients with Lasagna”).",
    },
    {
      concept: "mae",
      feature: "component-data-limitations",
      relation: "explains",
      note: "Rating error (MAE) does not apply: there are no per-user ratings to predict.",
    },
    {
      concept: "rmse",
      feature: "component-data-limitations",
      relation: "explains",
      note: "Rating error (RMSE) does not apply: there are no per-user ratings to predict.",
    },
    {
      concept: "strong-baselines",
      feature: "provider-models",
      relation: "implements",
      note: "Random pick and Highest rated run as yardsticks for every task.",
    },
    {
      concept: "strong-baselines",
      feature: "page-compare",
      relation: "visualises",
      note: "Compare methods shows any method next to the yardsticks.",
    },
    {
      concept: "offline-evaluation",
      feature: "provider-evaluation",
      relation: "implements",
      note: "Phase 2: offline tests with hidden answers (pantry masking, same-name recipes).",
    },
    {
      concept: "offline-evaluation",
      feature: "page-evaluation",
      relation: "visualises",
      note: "Phase 2: How well it works reports the offline results.",
    },
    {
      concept: "top-k-evaluation",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: metrics at K = 5, 10, 20, matching the top-10 lists in the UI.",
    },
    {
      concept: "ndcg",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: NDCG@10 is the main measure, fixed in advance.",
    },
    {
      concept: "recall-at-k",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: Recall@K in the similar-recipes test.",
    },
    {
      concept: "hit-rate-at-k",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: HitRate@K (found in top 10).",
    },
    {
      concept: "mrr",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: MRR (how close to first place).",
    },
    {
      concept: "beyond-accuracy-metrics",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: coverage, diversity, mean rating and unrated share next to accuracy.",
    },
    {
      concept: "catalog-coverage",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: catalogue coverage@10.",
    },
    {
      concept: "intra-list-diversity",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: intra-list diversity@10 (1 − ingredient cosine).",
    },
    {
      concept: "full-catalog-ranking",
      feature: "provider-evaluation",
      relation: "implements",
      note: "Phase 2: every test ranks the whole catalogue, not a sample.",
    },
    {
      concept: "statistical-significance-testing",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: Wilcoxon signed-rank test, hybrid vs content-based.",
    },
    {
      concept: "results-by-user-segment",
      feature: "provider-evaluation",
      relation: "evaluates",
      note: "Phase 2: results by ingredient count and cooking-time segment.",
      inferred: true,
    },
    {
      concept: "reproducibility-of-results",
      feature: "provider-evaluation",
      relation: "implements",
      note: "Phase 2: fixed seeds (42, 43, 44) and recorded library versions.",
    },
    {
      concept: "metric-implementation-libraries",
      feature: "provider-evaluation",
      relation: "implements",
      note: "Phase 2: metrics are hand-written, unit-tested and the library versions are recorded.",
    },
    {
      concept: "best-practice-checklist",
      feature: "provider-evaluation",
      relation: "implements",
      note: "Phase 2: the protocol follows the checklist (metric fixed in advance, baselines, seeds, significance, segments).",
    },
    {
      concept: "offline-online-phases",
      feature: "provider-ml-service",
      relation: "implements",
      note: "Phase 2: features are precomputed offline by `train`; the API scores requests online.",
    },
    {
      concept: "requirement-elicitation",
      feature: "component-fridge-input",
      relation: "implements",
      note: "The My fridge box asks only for what the ranking needs: what you have and the basics you always keep.",
    },
    {
      concept: "item-feature-representation",
      feature: "component-fridge-input",
      relation: "visualises",
      note: "Each chip is one ingredient. A recipe is treated as its set of ingredients.",
    },
    {
      concept: "constraint-based-recommender",
      feature: "component-fridge-filters",
      relation: "implements",
      note: "Avoid, diet, cooking time, dish type and missing ingredients allowed are hard rules. A recipe that breaks one is removed.",
    },
    {
      concept: "user-needs-and-domain-knowledge",
      feature: "component-fridge-filters",
      relation: "implements",
      note: "The filters capture your needs. Diet is worked out from ingredient knowledge, so it is labelled approximate.",
    },
    {
      concept: "top-n-recommendation",
      feature: "component-fridge-results",
      relation: "visualises",
      note: "Ranked lists, best first, split into Cook now, Almost there and Shopping needed.",
    },
    {
      concept: "dice-coefficient",
      feature: "component-fridge-results",
      relation: "visualises",
      note: "The match bar ('You have 7 of 9 ingredients') shows the one-sided overlap behind the score.",
    },
    {
      concept: "causal-explanation",
      feature: "component-fridge-results",
      relation: "implements",
      note: "Each card says why it was picked, for example 'Uses your chicken, rice and garlic.'",
    },
    {
      concept: "efficiency",
      feature: "component-fridge-results",
      relation: "implements",
      note: "One-line reasons, the match bar and the missing chips let you decide without opening a recipe.",
    },
    {
      concept: "explanation-goals",
      feature: "component-how-we-picked",
      relation: "implements",
      note: "The panel aims at transparency and saving time, and says so.",
    },
    {
      concept: "transparency",
      feature: "component-how-we-picked",
      relation: "implements",
      note: "Shows the filter step and the four scoring factors with their weights.",
    },
    {
      concept: "knowledge-based-use-cases",
      feature: "component-how-we-picked",
      relation: "explains",
      note: "A course note explains why this suits a new user whose needs change every time.",
    },
    {
      concept: "knowledge-based-strengths",
      feature: "component-how-we-picked",
      relation: "explains",
      note: "A course note explains that results react at once and strict rules such as allergies are always kept.",
    },
    {
      concept: "cascade-hybrid",
      feature: "component-how-we-picked",
      relation: "explains",
      note: "Explains the order: rules first, then the overlap score, then a small rating nudge.",
    },
    {
      concept: "constraint-relaxation",
      feature: "component-fridge-no-results",
      relation: "implements",
      note: "When nothing matches, it offers the smallest changes that bring recipes back, each with a count.",
    },
    {
      concept: "explaining-unsatisfiable-requests",
      feature: "component-fridge-no-results",
      relation: "implements",
      note: "Names the filter that blocks results, for example 'Remove the 20-minute limit'.",
    },
    {
      concept: "case-based-recommender",
      feature: "component-fridge-recipe-drawer",
      relation: "implements",
      note: "More like this reuses the similar-recipes search for the opened recipe.",
    },
    {
      concept: "functional-explanation",
      feature: "component-fridge-recipe-drawer",
      relation: "implements",
      note: "'Fits your filters: …' lists the rules this recipe meets.",
    },
    {
      concept: "top-n-recommendation",
      feature: "api-fridge",
      relation: "implements",
      note: "Returns ranked recipes in three buckets, with counts and reasons.",
    },
    {
      concept: "item-feature-representation",
      feature: "api-ingredients",
      relation: "implements",
      note: "Suggests catalogue ingredient names, including family names such as 'chicken'.",
    },
    {
      concept: "user-needs-and-domain-knowledge",
      feature: "api-ingredients-resolve",
      relation: "implements",
      note: "Maps what you type, such as 'scallions' or '2 eggs', onto catalogue ingredient names.",
    },
    {
      concept: "user-needs-and-domain-knowledge",
      feature: "provider-ingredient-matching",
      relation: "implements",
      note: "Synonyms, ingredient families and pantry basics are domain knowledge written as rules.",
    },
    {
      concept: "item-feature-representation",
      feature: "provider-ingredient-matching",
      relation: "implements",
      note: "Normalises each recipe into a clean ingredient set used for matching.",
    },
    {
      concept: "cascade-hybrid",
      feature: "provider-fridge-scoring",
      relation: "implements",
      note: "Hard filters run first, then the content score ranks what is left.",
    },
    {
      concept: "weighted-hybrid",
      feature: "provider-fridge-scoring",
      relation: "implements",
      note: "The score is a weighted sum: coverage, fridge share, few missing and a small rating weight.",
    },
    {
      concept: "constraint-based-recommender",
      feature: "provider-fridge-scoring",
      relation: "implements",
      note: "Removes recipes that break any filter before scoring.",
    },
    {
      concept: "content-based-recommendation",
      feature: "provider-fridge-scoring",
      relation: "implements",
      note: "Ranks recipes by their own ingredients, not by other users.",
    },
    {
      concept: "dice-coefficient",
      feature: "provider-fridge-scoring",
      relation: "implements",
      note: "Coverage is the one-sided version of Dice: how much of the recipe your fridge covers.",
    },
    {
      concept: "knowledge-based-recommendation",
      feature: "page-pantry",
      relation: "implements",
      note: "Your filters and the pantry basics are explicit knowledge the page reasons with.",
    },
    {
      concept: "cold-start",
      feature: "page-home",
      relation: "implements",
      note: "The home page starts from today's fridge, so it works with no history.",
    },
    {
      concept: "requirement-elicitation",
      feature: "page-home",
      relation: "implements",
      note: "The first thing the home page asks is what is in your fridge.",
    },
    {
      concept: "implicit-feedback",
      feature: "provider-user-data-store",
      relation: "implements",
      note: "Logs every recipe you open from a search, with its rank and group, and every saved search and plan, in an interaction table. Nothing uses it for ranking yet.",
    },
    {
      concept: "implicit-feedback",
      feature: "api-user-data",
      relation: "implements",
      note: "GET /api/me/interactions returns the role's log of opens and saves.",
    },
    {
      concept: "requirement-elicitation",
      feature: "provider-user-data-store",
      relation: "implements",
      note: "Keeps the fridge settings each role entered as that role's saved preferences.",
    },
    {
      concept: "user-needs-and-domain-knowledge",
      feature: "provider-knowledge-base",
      relation: "implements",
      note: "Stores the domain knowledge the fridge uses: ingredient synonyms and families, pantry staples and the words that rule out a diet.",
    },
    {
      concept: "implicit-feedback",
      feature: "page-kitchen",
      relation: "visualises",
      note: "Each saved search lists the recipes you opened from it.",
    },
    {
      concept: "requirement-elicitation",
      feature: "component-recent-searches",
      relation: "implements",
      note: "Offers your recent fridges as ready-made answers, so you do not retype them.",
      inferred: true,
    },
    {
      concept: "implicit-feedback",
      feature: "page-admin",
      relation: "visualises",
      note: "The Activity log tab lists every open and save for each role, and the overview ranks the most opened recipes.",
    },
    {
      concept: "implicit-feedback",
      feature: "api-admin",
      relation: "implements",
      note: "GET /api/admin/interactions returns the log of every role, filtered by role and activity, a page at a time.",
    },
    {
      concept: "item-feature-representation",
      feature: "page-admin",
      relation: "visualises",
      note: "The Recipe features tab shows the dish type, nutrition, time, rating and ingredients each recipe is stored with.",
    },
    {
      concept: "requirement-elicitation",
      feature: "page-admin",
      relation: "visualises",
      note: "The Preferences tab shows the fridge settings each role last entered.",
    },
    {
      concept: "user-needs-and-domain-knowledge",
      feature: "page-admin",
      relation: "visualises",
      note: "The Knowledge base tab shows the ingredient synonyms and families, staples and diet words stored in the kb tables.",
    },
  ],
});
