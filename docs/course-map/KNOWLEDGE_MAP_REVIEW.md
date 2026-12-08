# Knowledge map: review before building the Course map page

Generated from `knowledge-map.ts` (now `tools/knowledge-map/knowledge-map.ts`) during the first review. This is a snapshot; `docs/course-map/knowledge-map.md` and `docs/course-map/course-map.html` show the current map.

## Summary

| Documents | Concepts | Core | Features | Mappings | Core concepts with no feature | Features with no concept |
|---|---|---|---|---|---|---|
| 8 | 209 | 112 | 40 | 81 | 64 | 19 |

**Legend.** ★ = core, ◦ = supporting. ⚠ = inferred (not read word-for-word from the slide; needs your check). Pages are the PDF page index (1-based).

## How the concepts were read

- Text was extracted with `pdftotext` per page; whole slides were not rendered. Build-up slides (the same slide repeated with one more bullet) are cited across all their pages.
- Some formulas were reconstructed from broken symbols: ws3 Dice ∩ and the probabilistic / mean-profile symbols, ws5 p16 “beta”, ws6 p19 logic symbols, ws6 p20 weighted attribute similarity. These concepts are marked ⚠.
- ws7 p10 and p16 have text truncated in the source PDF.
- Merged duplicates: three cold-start entries → `cold-start`; `sparsity` → `data-sparsity`; `hybrid-motivation` → `hybrid-recommender`; two attribute-similarity entries → `attribute-similarity`; `latent-item-representations` → `embeddings`; `latent-factors` → `dimensionality-reduction`. A merged concept keeps every source.
- Type choices: similarity measures (cosine, Dice, attribute similarity, preparation-effort similarity) are `method`; beyond-accuracy measures are `metric`.
- Group recommendation and least misery (used by *Cook for a group*) are **not in the decks**, so no concept was created for them.

## 1. Concepts by document

### ws_2026_1: What Makes Up a Recommender System

*An introduction to recommendation using a small shop example: finding similar users and items from ratings and predicting what a user will like.* · 28 pages · 17 concepts (17 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ★ | `user-item-rating-matrix`<br>User-item rating matrix | data | 4, 14, 15, 16, 17, 18, 19, 20 | A table with one row per customer and one column per product, holding the star ratings people gave, with gaps where they gave none. | User-Item-Matrix (ratings r_{u,i}, row and column averages) |  |
| ★ | `similar-users-and-items`<br>Similar users and similar items | concept | 4, 5, 6, 7 | Two people are alike if they rate things almost the same way; two products are alike if people rate both almost the same way. | Similar Items / Similar Users (sloppy vs. more precise definition) |  |
| ◦ | `normalized-absolute-rating-difference`<br>Normalized absolute rating difference | method | 5, 6, 7 | A first, simple way to score how alike two people or products are by comparing how far apart their ratings are. | Normalized Absolute Rating Difference (suggestion by Claude) |  |
| ★ | `mean-centering`<br>Centering ratings around the average | data | 8, 9, 10, 11, 12, 20 | Subtract the average rating from each rating so that a very good and a very bad rating become opposite numbers. | Mean-centering (shift ratings around the average score; center outlier users around their own mean) |  |
| ★ | `pearson-correlation`<br>Pearson correlation similarity | method | 8, 9, 10, 11, 12, 16, 17, 18, 19 | A standard statistical score from -1 to +1 that says how strongly two people (or two products) rate things in the same direction. | Pearson correlation sim(u,v) over co-rated items I_uv; sim(i,j) over common raters U_ij |  |
| ★ | `adjusted-cosine-similarity`<br>Adjusted cosine similarity | method | 12, 21, 22, 23 | A way to score how alike two products are that first removes each person's habit of rating generally high or low. | Adjusted Cosine Similarity sim(i,j) with user-mean-centered ratings (r_{u,i} - r̄_u) |  |
| ★ | `recommendation-problem`<br>The recommendation problem | concept | 14, 15 | Guess how a person would rate products they have not tried yet, and only suggest the ones they are predicted to like. | Principle of Recommendation: recommend only items predicted to be liked (predict unknown ratings) |  |
| ★ | `recommender-systems-hypothesis`<br>Recommender systems hypothesis | concept | 16, 17, 18, 19 | People who agreed on many products in the past will probably agree on other products too. | Recommender Systems Hypothesis |  |
| ★ | `user-based-cf`<br>User-based collaborative filtering | method | 16, 17, 18, 19, 20, 24 | Predict a person's rating of a product from the ratings of the few people most similar to them, giving closer matches more weight. | User-Based Collaborative Filtering; top-k neighbourhood N_i(u); r̂_{u,i} = r̄_u + Σ sim(u,v)(r_{v,i} − r̄_v) / Σ \|sim(u,v)\| |  |
| ★ | `item-based-cf`<br>Item-based collaborative filtering | method | 21, 22, 23 | Predict a person's rating of a product from how they rated the products most similar to it. | Item-based Collaborative Filtering; r̂_{u,i} = Σ_{j∈N_u(i)} sim(i,j) r_{u,j} / Σ \|sim(i,j)\| |  |
| ★ | `top-n-recommendation`<br>Creating a top-N list | method | 24 | Predict a rating for every product the person has not rated, sort them, and show the best few. | Creating Recommendations: predict all unrated items, sort, present top n |  |
| ◦ | `cf-challenges`<br>Challenges of neighbourhood methods | concept | 24 | Practical problems: too few similar people or ratings, how to treat opposite tastes, and very high computing cost. | Challenges 1-4: enough similar users, enough item ratings, negative similarities, huge resource consumption |  |
| ★ | `data-sparsity`<br>Sparsity of interaction data | data | 24, 26, 27, 28 | Most people have rated only a tiny share of products, so the ratings table is mostly empty. | Sparsity of interaction data (the item-user-matrix) | ws8 p4,7,10,12 |
| ★ | `content-based-recommendation`<br>Content-based recommendation | method | 26, 27, 28 | Recommend items by looking at what they contain, using search-engine techniques that weigh important words in documents. | TF-IDF approaches from Information Retrieval: Content-based Recommendations | ws3 p7,8,26,27 |
| ★ | `dimensionality-reduction`<br>Latent factors (dimensionality reduction) | method | 26, 27, 28 | Replace the huge, mostly empty ratings table with a small number of hidden traits that describe people and products. | Dimensionality reduction; surface features substituted by Latent Factors | ws8 p8,9,10,11,12 |
| ◦ | `embeddings`<br>Embeddings | method | 26, 27, 28 | Deep learning represents people and products as lists of numbers that capture hidden traits. | Embeddings are latent factors (Deep Learning) | ws3 p19,20,21,22,23,24 |
| ◦ | `generative-ai-recommendation`<br>Generative AI for recommendation | method | 26, 27, 28 | Treat a person's ratings as a sequence or network forming a context, which generative AI can read together with text and images. | NLP view: ratings as sequences or graphs forming a context; Generative AI, multimodal comprehension |  |

Notes:
- `user-item-rating-matrix`: ws_2026_1.pdf: Pages 4 and 14-15 show the jacket table (Anna, Ben, Clara, later Alex with missing ratings); pages 16-20 are titled around the User-Item-Matrix.
- `normalized-absolute-rating-difference`: ws_2026_1.pdf: Pages 5-7 are build steps of the same slide; only the similarity values table is given, no formula.
- `mean-centering`: ws_2026_1.pdf: Page 12 adds centering each user around their own mean for outlier users (leading to adjusted cosine).
- `pearson-correlation`: ws_2026_1.pdf: User version with formula on page 11; item version on page 12; worked similarities with Alex on pages 16-19.
- `user-based-cf`: ws_2026_1.pdf: k nearest users ranked by Pearson r on pages 16-19; workflow on page 20; prediction for Alex's jackets on page 24.
- `data-sparsity`: ws_2026_1.pdf: Importance judged from the 'main issue' wording; the deck gives it one slide (pages 26-28 are build steps) plus challenges 1-2 on page 24.
- `content-based-recommendation`: ws_2026_1.pdf: Motivated by the second issue: CF knows nothing about users and items. ws_2026_3.pdf: Pages 7-8 include a diagram: rated recipes (Carbonara 5, Thai curry 4, Lentil soup 2) linked by feature similarity to not-yet-cooked recipes (Lasagna, Pad thai recommended; Bean stew not).

### ws_2026_2: Evaluation of Recommender Systems

*How to judge whether a recommender is good, using offline tests on logged data, online experiments with real users, user studies and best practices.* · 32 pages · 58 concepts (58 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ◦ | `quality-perspectives`<br>Perspectives on a good recommender | concept | 4 | Data scientists, shop owners and users each define 'good' differently: accuracy, more sales, or suggestions that fit and pleasantly surprise. | Machine Learning, Shop Operator and User perspectives |  |
| ◦ | `evaluation-validity-criteria`<br>Validity and reliability of evaluation | concept | 4 | Questions to ask of any test: does it work on this data, on other data, is the data typical, does it react to change, does it help business? | Internal Validity, External Validity, Reliability, Sensitivity, Impact |  |
| ★ | `evaluation-paradigms`<br>Evaluation paradigms compared | concept | 5, 6 | No single number shows a good recommender, so past-data tests, user studies and live experiments are combined, each with its own cost and weakness. | Evaluation Paradigms: offline (historical logs), user studies (lab, surveys), online (A/B tests, interleaving) |  |
| ★ | `evaluation-pipeline`<br>The evaluation pipeline | concept | 7 | Many cheap tests on past data narrow down candidates, then fewer costly live tests decide what launches, and new logs feed the next round. | Offline evaluation → Off-policy evaluation → Interleaving → A/B test → Launch (monitor KPIs and drift, keep logging) |  |
| ★ | `offline-evaluation`<br>Offline evaluation | concept | 5, 6, 7, 9 | Testing a recommender on stored past behaviour; cheap and repeatable, but blind to how real users would react now. | Offline evaluation on historical logs / fixed benchmark datasets |  |
| ◦ | `logged-data-bias`<br>Bias in logged data | concept | 5, 6, 23 | Past records only show reactions to what the old system chose to show, so they are skewed toward that system. | Logs biased by the old system; logged data only shows feedback for items the old policy showed |  |
| ★ | `mae`<br>Mean absolute error (MAE) | metric | 9, 31 | The average size of the gap between predicted and true ratings; easy to understand. | MAE = 1/\|T\| Σ \|r̂_ui − r_ui\| |  |
| ★ | `rmse`<br>Root mean square error (RMSE) | metric | 9, 31 | Like average rating error, but big mistakes count much more; the measure used in the Netflix Prize. | RMSE = sqrt(1/\|T\| Σ (r̂_ui − r_ui)²) |  |
| ★ | `top-k-evaluation`<br>Top-K ranking evaluation | concept | 10, 11, 12, 32 | Judge only the short list users actually see: how many good items appear in it and how high, at a list length matching the screen. | Ranking (top-K) accuracy metrics; cutoff K matching the UI (e.g. K = 10) |  |
| ◦ ⚠ | `filter-bubble`<br>Filter bubble (discussion point) | concept | 10, 11, 12 | A question raised for discussion: whether ranking-focused recommending narrows what people get to see. | Filter Bubble (points to consider, alongside relation to neural networks) |  |
| ◦ | `precision-at-k`<br>Precision@K | metric | 13 | Of the K items shown, the share that the user actually finds relevant. | Precision@K (not position-aware) |  |
| ★ | `recall-at-k`<br>Recall@K | metric | 7, 13, 31 | Of all the items a user finds relevant, the share that made it into the top K. | Recall@K (not position-aware) |  |
| ◦ | `hit-rate-at-k`<br>Hit rate@K | metric | 13, 31 | Scores 1 if at least one relevant item appears in the top K list, otherwise 0. | HitRate@K / HR@K |  |
| ◦ | `f1-at-k`<br>F1@K | metric | 13 | A single score that balances Precision@K and Recall@K. | F1@K: harmonic mean of Precision@K and Recall@K |  |
| ◦ | `mrr`<br>Mean reciprocal rank (MRR) | metric | 13, 31 | Rewards lists where the first good item appears near the top; useful when the user needs just one good item. | MRR: 1/rank of the first relevant item, averaged over users |  |
| ◦ | `map-at-k`<br>Mean average precision (MAP@K) | metric | 13 | Averages how precise the list is at every point where a relevant item appears, then averages over users. | MAP@K: mean over users of average precision at each relevant hit |  |
| ★ | `ndcg`<br>NDCG@K | metric | 7, 13, 14, 15, 16, 17, 31 | Scores a ranked list by rewarding relevant items more the higher they appear, compared with the best possible order. | DCG@K = Σ (2^{rel_k} − 1)/log2(k+1); IDCG@K; NDCG@K = DCG@K / IDCG@K |  |
| ◦ | `auc`<br>AUC | metric | 13, 31 | The chance that a randomly picked relevant item is ranked above a randomly picked irrelevant one. | AUC (whole list); Group AUC (per-user) |  |
| ◦ | `per-user-macro-averaging`<br>Average per user first | other | 14 | Compute the score for each user, then average across users, so very active users do not dominate the result. | Macro-average: average per user first, then across users |  |
| ◦ | `metric-implementation-libraries`<br>Use tested metric libraries | other | 14, 32 | Metric code differs between tools, so use a well-tested library and record which version you used. | Well-tested libraries (RecBole, Elliot, TorchMetrics); metric implementation and library version documented |  |
| ★ | `beyond-accuracy-metrics`<br>Beyond-accuracy metrics | concept | 18, 32 | Measures for shop owners and users besides accuracy, such as variety, newness, fairness and how much of the catalogue gets shown. | Metrics for the Provider and User Perspective; beyond-accuracy metrics; linear combination with predicted ratings |  |
| ◦ | `catalog-coverage`<br>Catalog coverage | metric | 7, 18, 31 | How much of the whole product range ever gets recommended to anyone. | Share of items appearing in any top-K list; Gini index or entropy of recommendation counts |  |
| ◦ | `user-coverage`<br>User coverage | metric | 18 | For how many users the system can produce at least some good recommendations. | Share of users with ≥ 1 hit; metrics split by cold-start vs. active users |  |
| ◦ | `intra-list-diversity`<br>Intra-list diversity | metric | 7, 18 | How different the items within one person's list are from each other. | ILD: mean pairwise distance (1 − cosine similarity of embeddings or genres) |  |
| ◦ | `aggregate-diversity`<br>Aggregate diversity | metric | 18 | Whether different people get different lists rather than everyone seeing the same items. | Distinct items across all lists; Jaccard distance between users' lists |  |
| ◦ | `novelty`<br>Novelty | metric | 18, 31 | Whether recommended items are things the user probably did not know about, measured by how unpopular they are. | Mean self-information −log2 p(i), p(i) = item popularity |  |
| ◦ | `serendipity`<br>Serendipity | metric | 18, 31 | Whether recommended items are both relevant and unexpected, i.e. good finds a simple bestseller list would not have shown. | Relevant hits not recommended by a simple baseline (e.g. most-popular) |  |
| ◦ | `popularity-bias`<br>Popularity bias | metric | 16, 17, 18, 31 | The tendency to push already-popular items; a model can score well just by recommending the same bestsellers to everyone. | Average recommendation popularity (ARP); share of long-tail items (APLT) |  |
| ◦ | `calibration`<br>Calibration of recommendation lists | metric | 18 | Whether the mix of a list, such as its genres, matches the mix of things the user has liked before. | KL divergence between genre distribution of history and of recommendations |  |
| ◦ | `fairness`<br>Fairness | metric | 18, 31 | Whether different user groups and different sellers or creators are treated equitably by the recommendations. | Accuracy gap across user groups; exposure share per provider vs. merit; provider exposure fairness |  |
| ★ | `data-splitting`<br>Splitting data into training and test sets | data | 20 | How past data is divided into a learning part and a testing part; this choice changes results more than many model tweaks. | Strategies for Data Splitting (training and test data from a user-item-matrix) |  |
| ★ | `temporal-split`<br>Global temporal split | data | 7, 20, 32 | Train on everything before a cut-off date and test on what happened after, so no future information leaks into training. | Global temporal split; no future leakage |  |
| ◦ | `leave-last-out`<br>Leave-last-out split | data | 20, 31 | Keep each user's most recent interaction (or last few) for testing; suited to predicting the next item. | Leave-last-out (last interaction or last n per user) |  |
| ◦ | `random-holdout`<br>Random holdout / k-fold | data | 20 | Randomly set aside part of each user's interactions for testing; only when dates are missing, because it leaks future information. | Random holdout / k-fold |  |
| ◦ | `user-based-split`<br>User-based split | data | 20 | Hold out entire users for testing, to check how the system handles people it has never seen. | User-based split (hold out whole users) for cold-start and inductive models |  |
| ◦ | `reproducibility-of-results`<br>Reproducibility and simple baselines | concept | 20 | Studies found that carefully tuned simple methods matched or beat neural models once the test procedure was fixed. | Reproducibility studies (e.g. Ferrari et al., RecSys 2019) |  |
| ★ | `full-catalog-ranking`<br>Full-catalog ranking | other | 21, 32 | Rank every product in the catalogue when testing, and leave out items the user already had in training, the same way for all models. | Candidate scoring: full ranking over the whole catalog; exclude training-history items |  |
| ◦ | `sampled-metrics`<br>Sampled metrics pitfall | other | 21, 32 | Ranking the true item among only a few random others is cheaper but can flip which model looks best; avoid or correct it. | Sampled metrics (e.g. 100 random negatives; Krichene & Rendle, KDD 2020) |  |
| ★ | `strong-baselines`<br>Strong, equally tuned baselines | other | 22, 32 | Always compare against simple standard methods, tuned as carefully as your own model. | Baselines: most-popular, item-kNN, tuned matrix factorization or EASE |  |
| ★ | `statistical-significance-testing`<br>Statistical rigour | other | 22, 32 | Repeat runs with different random seeds, report confidence ranges and check whether differences between models are real. | Multiple seeds, confidence intervals, paired tests over users (paired t-test or Wilcoxon), correction for multiple comparisons |  |
| ★ | `off-policy-evaluation`<br>Off-policy (counterfactual) evaluation | other | 7, 23, 31, 32 | Estimate how a new recommender would have done using records from the old one, by reweighting what the old one showed. | Counterfactual (off-policy) evaluation; logged propensities; IPS, SNIPS, DR |  |
| ★ | `ips`<br>Inverse propensity scoring (IPS) | metric | 7, 23, 31 | Weight each logged reaction by how much more or less likely the new system is to show that item than the old one. | V̂_IPS(π) = 1/n Σ π(a_i\|x_i) r_i / π0(a_i\|x_i) |  |
| ◦ | `snips-clipped-ips`<br>Clipped IPS and SNIPS | metric | 7, 23, 31 | Variants of reweighting that cap or rescale the weights, giving steadier estimates at the cost of a small bias. | Clipped IPS / SNIPS (self-normalized IPS) |  |
| ★ | `online-evaluation`<br>Online evaluation | concept | 5, 6, 25, 26 | Testing with real users on the live system, the final judge, because it captures real behaviour and feedback loops. | Online evaluation: the final arbiter |  |
| ★ | `ab-test`<br>A/B test | other | 5, 6, 7, 25, 31 | Randomly split users into groups that each see one version, then compare outcomes such as sales; needs lots of traffic and weeks. | A/B test |  |
| ★ | `interleaving`<br>Interleaving | other | 5, 6, 7, 25, 31 | Mix two systems' lists for the same user and credit whichever system's items get clicked; far more sensitive than A/B for ranking. | Interleaving (team-draft, balanced) |  |
| ◦ | `bandit-testing`<br>Multi-armed / contextual bandits | other | 25 | Shift more users toward the better-performing version while the test is still running, losing less along the way. | Multi-armed / contextual bandits (adaptive traffic allocation) |  |
| ★ | `online-kpis`<br>Online engagement, business and retention metrics | metric | 7, 26, 31 | Live numbers to track: clicks and watch time, purchases and revenue, and whether users keep coming back. | Engagement (CTR, add-to-cart, watch/dwell time, session length); Business (conversion rate, revenue per user, GMV, subscriptions); Retention (return rate, DAU/MAU, churn) |  |
| ★ | `guardrail-metrics`<br>Guardrail metrics | metric | 7, 26, 31, 32 | Safety numbers that must not get worse during a test, such as speed, errors, complaints and fair exposure for providers. | Guardrails: latency, error rates, complaint or 'not interested' rates, diversity of consumption, creator/provider exposure |  |
| ◦ | `online-test-pitfalls`<br>Pitfalls of online tests | concept | 26 | Clicks can rise while satisfaction falls, early excitement fades, and shared marketplaces break the assumption that groups are independent. | Clickbait (CTR vs. satisfaction), novelty effects (run ≥ 2 weeks), network and marketplace effects (cluster designs) |  |
| ◦ ⚠ | `feedback-loops`<br>Feedback loops | concept | 7, 25, 29 | Recommendations change what users do, which changes the data the system later learns from; past data cannot show this. | Feedback loops (shown only online or via simulation) |  |
| ★ | `user-studies`<br>User studies and surveys | concept | 5, 6, 7, 28 | Ask real people, in a lab, online or inside the product, whether recommendations feel useful, varied, trustworthy and well explained. | Lab or crowdsourced studies; ResQue and Knijnenburg et al. user-centric framework; in-product surveys |  |
| ◦ | `user-simulation`<br>User simulation | other | 29 | Computer models of how users react over time, used to study long-term effects before launch; only as good as their assumptions. | User simulators (e.g. RecSim, KuaiSim) |  |
| ◦ | `llm-as-judge`<br>LLM as judge | other | 29 | A large language model rates how relevant or well explained recommendations are for a given user profile. | LLM-as-judge (LLM-based evaluation, emerging) |  |
| ◦ | `llm-user-agents`<br>LLM-powered user agents | other | 29 | AI agents built on language models pretend to be users who browse, click and give feedback. | LLM-powered user agents (e.g. RecAgent, Agent4Rec) |  |
| ★ | `metric-cheat-sheet`<br>Metric cheat sheet by goal | other | 31 | A lookup table telling which main and extra measures to use for each goal, from star ratings to launch decisions. | Metric Cheat Sheet by Goal |  |
| ◦ | `results-by-user-segment`<br>Results by user segment | other | 18, 32 | Report results separately for new, occasional and heavy users, since a system can work well for some and badly for others. | Breakdown by user segment (cold-start, light, heavy users); split by cold-start vs. active users |  |
| ★ | `best-practice-checklist`<br>Best-practice evaluation checklist | other | 32 | A ten-point list of what a sound evaluation must include, from choosing the metric early to a long online test before launch. | Best-Practice Checklist |  |

Notes:
- `evaluation-pipeline`: ws_2026_2.pdf: Offline evaluation must be repeated with chronologically newer production data; user studies are an optional side step for perceived quality and trust.
- `offline-evaluation`: ws_2026_2.pdf: Typical for research; 'fails the dynamics of user behavior' in production (pages 5-6).
- `top-k-evaluation`: ws_2026_2.pdf: Motivated by the limitation that rating errors on never-seen items count as much as errors at the top. Checklist (page 32): choose primary metric and K before experiments.
- `filter-bubble`: ws_2026_2.pdf: The slides only name 'Filter Bubble?' as a point to consider; the plain summary's wording is my interpretation, not slide text.
- `precision-at-k`: ws_2026_2.pdf: Typical use: when screen slots are scarce and every slot should be good.
- `recall-at-k`: ws_2026_2.pdf: Used at large K (100-1000) for candidate generation/retrieval (page 31).
- `hit-rate-at-k`: ws_2026_2.pdf: Typical for leave-one-out setups and next-item/session recommendation.
- `ndcg`: ws_2026_2.pdf: Worked example with K = 3 giving NDCG@3 ≈ 0.69 (pages 15-17). De-facto standard; supports graded relevance.
- `auc`: ws_2026_2.pdf: Used for CTR models and pairwise ranking; ignores top-heaviness. Cheat sheet pairs it with log loss and calibration for CTR/ranking models.
- `beyond-accuracy-metrics`: ws_2026_2.pdf: Page 18: new scores can be computed as linear combinations of predicted ratings and chosen additional metrics. Page 32: report beyond-accuracy metrics next to accuracy.
- `popularity-bias`: ws_2026_2.pdf: Pages 16-17 raise it as a discussion point about NDCG ('same bestsellers to everyone').
- `calibration`: ws_2026_2.pdf: Page 31 also lists 'calibration' for CTR/ranking models; that refers to a different (probability) sense and is not cited here.
- `off-policy-evaluation`: ws_2026_2.pdf: Requires logging propensities (probability the old system showed each item); checklist asks to log them in production. Cheat sheet adds checking the effective sample size of weights. DR is only named (pages 7, 31); 'more methods ... discussed elsewhere'.
- `ips`: ws_2026_2.pdf: Unbiased but high variance when the new policy differs strongly from the logging policy.
- `interleaving`: ws_2026_2.pdf: Often 10-100x more sensitive than A/B for ranking preference; only measures relative click preference, not business KPIs.
- `bandit-testing`: ws_2026_2.pdf: Harder to analyze; biased effect-size estimates.
- `online-kpis`: ws_2026_2.pdf: Retention best reflects lasting value but moves slowly.
- `feedback-loops`: ws_2026_2.pdf: The slides mention feedback loops without defining them; the summary's explanation of the loop is my wording. Page 7 shows production logs becoming next round's training data.
- `user-studies`: ws_2026_2.pdf: Covers perceived accuracy, diversity, novelty, explanation quality, trust and intention to reuse; surveys can calibrate engagement proxies.
- `best-practice-checklist`: ws_2026_2.pdf: Covers both offline items (metric and K, temporal split, full-catalog ranking, baselines, significance, beyond-accuracy, segments, library version) and online items (propensity logging, long-term metrics and guardrails).

### ws_2026_3: Content-Based Recommendations

*How to describe items by their features (using a recipe dataset), measure how similar items are, and recommend items similar to those a user liked.* · 31 pages · 16 concepts (14 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ★ | `content-based-recommendation`<br>Content-based recommendation | method | 7, 8, 26, 27 | Recommend items by looking at what they contain, using search-engine techniques that weigh important words in documents. | TF-IDF approaches from Information Retrieval: Content-based Recommendations | ws1 p26,27,28 |
| ◦ | `embeddings`<br>Embeddings | method | 19, 20, 21, 22, 23, 24 | Deep learning represents people and products as lists of numbers that capture hidden traits. | Embeddings are latent factors (Deep Learning) | ws1 p26,27,28 |
| ★ | `content-based-pipeline`<br>Content-based recommendation pipeline | method | 26, 27 | Four steps: pick a user, collect what they liked and disliked, learn their taste from item features, then predict ratings for unseen items. | Pipeline for Content-Based Recommendations with liked items Iu+ (e.g. rated 4 or 5) and disliked items Iu- |  |
| ★ | `item-feature-representation`<br>Item features instead of ratings | data | 4, 5, 6 | Describe each item by its properties (for recipes: nutrition, effort, ingredients), which needs more data than a ratings table. | Content representation: features of items (cal, protein, carbohydrates, fat; duration, no. preparation steps; list of all ingredients) |  |
| ★ | `feature-engineering`<br>Feature engineering by purpose | data | 10, 11, 12, 19, 20, 21, 22, 23, 24 | Choosing which item properties to compare is a design decision that depends on what the recommender is for. | Feature engineering as a heuristic approach; features vs. purpose of the RS (nutritional values: Nutrition Counselling; complexity: Everyday Help for quick dishes; ingredients: Gourmet Preference Assistant) |  |
| ★ | `nutritional-value-vector`<br>Nutrition vector | data | 13, 14, 15 | Represent each recipe as four numbers: calories, protein, carbohydrates and fat. | Numerical features: 4D vector (kcal, proteins, carbohydrates, fat), e.g. Cheddar Broccoli Casserole (97, 3.16087, 6.37818, 6.94262) |  |
| ◦ | `nutrition-normalisation`<br>Nutrition normalisation | data | 13, 14 | Rescale each nutrition number to between 0 and 1 so no single measure dominates the comparison. | Normalize each dimension separately in [0, 1] |  |
| ◦ | `recipe-clustering`<br>Clustering recipes | data | 13, 14 | Once recipes are numeric vectors, they can be grouped into clusters of similar recipes and plotted in two dimensions. | Recipes can be clustered; figure: k-means clusters shown in PCA projection and t-SNE projection |  |
| ★ | `cosine-similarity`<br>Cosine similarity | method | 15 | Measures how similar two items are by the angle between their number lists, ignoring overall size. | Cosine between two nutritional value vectors; five nearest neighbors of Cheddar Broccoli Casserole |  |
| ◦ ⚠ | `preparation-effort-similarity`<br>Similarity by cooking effort | method | 16 | Recipes can also count as similar when they take the same time and number of steps to prepare. | Similar time and preparation steps needed (duration, preparation steps) |  |
| ★ | `tf-idf`<br>TF-IDF on ingredient lists | data | 17, 29, 30, 31 | Treat each recipe's ingredient list as a document and weight ingredients by how distinctive they are across all recipes. | TF-IDF vector for each recipe relative to the corpus; similarity based on ingredients lists and TF-IDF (distances 0.3716-0.4920) |  |
| ★ | `dice-coefficient`<br>Dice coefficient | method | 18, 28 | Compares two recipes by counting shared ingredients relative to the total number of ingredients in both. | DICE-coefficient: 2 · \|ingredients(ri) ∩ ingredients(rj)\| / (\|ingredients(ri)\| + \|ingredients(rj)\|) |  |
| ★ | `cold-start`<br>Cold start | concept | 19, 20, 21, 22, 23, 24 | New users or new recipes have no history yet, so methods that learn from past ratings cannot help them. | Cold-start problem (new user / new item) | ws4 p7,28; ws5 p4,10,17 |
| ★ | `probabilistic-content-recommendation`<br>Probabilistic approach | method | 28 | Estimate the chance a user will rate an unseen recipe highly given which ingredients it contains, then recommend the most likely ones. | P(r(x) = c \| in-list(i1) ∧ … ∧ in-list(iN)); choose top-k items by P(r(x) = 4 ∨ r(x) = 5 \| …) |  |
| ★ | `mean-tfidf-user-profile`<br>Average-profile nearest neighbours | method | 29, 30, 31 | Average the ingredient vectors of recipes a user liked, then recommend unseen recipes closest to that average. | p(u) = 1/\|Iu+\| · Σ_{x∈Iu+} tf-idf(x); Option 1 – Simple Nearest Neighbor Approach (k most similar unseen items) |  |
| ★ | `linear-regression-user-profile`<br>Regression user profile | method | 29, 30, 31 | Learn how much each ingredient raises or lowers a user's rating, then predict ratings for unseen recipes and pick the top ones. | r(u, x) = b(u) + w(u) · tf-idf(x); b(u) user bias, w(u) weight vector over ingredients; Option 2 – Machine Learning Approach |  |

Notes:
- `feature-engineering`: ws_2026_3.pdf: Pages 19-24 restate it as 'finding the best representation for items is a creative act (of engineering)'.
- `nutrition-normalisation`: ws_2026_3.pdf: The slide does not name the normalisation method (e.g. min-max); only the [0, 1] target range is stated.
- `recipe-clustering`: ws_2026_3.pdf: k-means, PCA and t-SNE appear only in the figure titles (embedded image), not in slide text.
- `cosine-similarity`: ws_2026_3.pdf: Typed as 'data' (similarity measure on item representations); no evaluation-metric meaning in this deck.
- `preparation-effort-similarity`: ws_2026_3.pdf: Slide does not state which similarity measure is used; importance borderline (one worked table).
- `dice-coefficient`: ws_2026_3.pdf: The intersection symbol was not extractable from the PDF text layer and was restored; the formula structure is otherwise as printed. Page 28 builds the probabilistic approach on it.
- `cold-start`: ws_2026_5.pdf: Named as a CF/content-based weakness (p.4), the trigger for switching to knowledge/content-based recommenders (p.10), and eased by mixed hybrids (p.17).
- `probabilistic-content-recommendation`: ws_2026_3.pdf: Logical symbols (∧, ∨, ∈, and the truth value of in-list) were not extractable from the PDF text layer and were restored from context.

### ws_2026_4: Knowledge-Based Recommendations

*How to recommend using expert-encoded knowledge (constraints, utilities, case similarity), handle impossible requests, let users critique results, and combine this with learning and LLMs.* · 35 pages · 26 concepts (25 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ★ | `cold-start`<br>Cold start | concept | 7, 28 | New users or new recipes have no history yet, so methods that learn from past ratings cannot help them. | Cold-start problem (new user / new item) | ws3 p19,20,21,22,23,24; ws5 p4,10,17 |
| ★ | `knowledge-based-recommendation`<br>Knowledge-based recommendation | method | 4, 5, 6, 7 | Recommendations come from rules and similarity measures written by experts, not learned from other users' behaviour. | Knowledge-based recommendations: rules, constraints, or similarity measures that experts encode in advance |  |
| ★ | `user-needs-and-domain-knowledge`<br>User needs and domain knowledge | concept | 4, 5, 6 | Besides item facts, the system needs to know what the user needs and the situation, such as a daily calorie target and portion size. | Knowledge about item properties, user needs (daily kcal target 2,200) and domain/context knowledge (portion 300 gr = 291 kcal, 0.2 l wine = 180 kcal); reasoning e.g. constraint-based |  |
| ★ | `knowledge-based-use-cases`<br>When to use knowledge-based recommenders | concept | 7 | Best for rarely bought complex products, brand-new users, needs that change over time, and when decisions must be explained. | Rarely bought complex items; cold start; explicit, changing requirements; need for explanation and accountability |  |
| ★ | `constraint-based-recommender`<br>Constraint-based recommender | method | 9, 10, 11 | Filter the catalogue with rules linking user requirements to product properties and return every item that satisfies all of them. | Constraint-based recommender: filter rules, compatibility/incompatibility rules; recommendation as a constraint satisfaction problem or conjunctive database query |  |
| ★ | `maut`<br>Multi-attribute utility (MAUT) | method | 9, 10, 11, 31, 32, 33, 34 | Rank acceptable items by a weighted score over several attributes, with weights taken from the user's profile. | Multi-attribute utility theory (MAUT); utility over kcal (and complexity) weighted from the user profile |  |
| ★ | `constraint-relaxation`<br>Conflict diagnosis and relaxation | method | 12, 13, 14, 15, 21, 22, 23, 24, 35 | When no item meets every requirement, find the smallest set of clashing wishes and suggest which to loosen. | Minimal sets of conflicting requirements (minimal conflict sets), diagnosis and repair, relaxations (e.g. substitute mascarpone with ricotta) |  |
| ◦ | `quickxplain-fastdiag`<br>QuickXPlain and FastDiag | method | 12, 13, 14, 15 | Named algorithms that quickly find the smallest sets of conflicting requirements and ways to fix them. | QuickXPlain and FastDiag compute minimal conflict sets and diagnoses efficiently |  |
| ★ | `case-based-recommender`<br>Case-based recommender | method | 16, 17, 18, 19, 20 | Find catalogue items most similar to what the user asked for, so something close is offered even without a perfect match. | Case-based recommenders: catalogue of past cases, per-attribute similarity functions; retrieves items most similar to the stated query; degrades gracefully |  |
| ◦ | `attribute-similarity`<br>Attribute similarity | method | 16 | Compare two items attribute by attribute, weight each attribute, and add the results into one similarity. | Weighted attribute similarity sim(C,Q) = Σ w_a · sim_a(C,Q) | ws6 p20 |
| ★ | `critiquing`<br>Critiquing | concept | 17, 18, 19, 20, 25, 26, 35 | The user reacts to a shown item, such as "like this but cheaper", and the system adjusts its suggestions. | Critiquing (e.g. "like this, but cheaper", "more megapixels"); refine step of the interaction loop |  |
| ◦ | `unit-critique`<br>Unit critique | concept | 17, 18, 19, 20 | A critique that changes just one attribute, for example asking for something cheaper. | Unit critiques change one attribute |  |
| ◦ | `compound-critique`<br>Compound critique | concept | 17, 18, 19, 20 | A critique that changes several attributes at once, for example cheaper and lighter. | Compound critiques change several at once ("cheaper and lighter") |  |
| ◦ | `dynamic-critique`<br>Dynamic critique | concept | 17, 18, 19, 20 | Combined critique suggestions generated from the items still available, so options fit what is actually left. | Dynamic critiques: compound critiques mined from the remaining candidates (adaptation to candidates) |  |
| ★ | `knowledge-based-interaction-flow`<br>Interaction flow | method | 21, 22, 23, 24, 25, 26, 35 | The loop: ask for needs, filter or retrieve items, fix failures, rank, explain, then let the user refine. | Typical interaction flow: elicit requirements, filter or retrieve, handle failure, rank (utility or similarity), explain, refine |  |
| ◦ | `requirement-elicitation`<br>Requirement elicitation | concept | 21, 22, 23, 24, 35 | Ask the user what they need through a dialogue or form, skipping irrelevant questions and offering default answers. | Elicit requirements via conversational dialogue or form; personalised by skipping irrelevant questions or proposing default values |  |
| ★ | `explainability`<br>Explanations | concept | 7, 25, 26, 28, 35 | The system tells the user why each item was recommended, such as fitting their budget. | Explain step ("recommended because it fits your budget and supports 4K video"); transparency, explanation and accountability |  |
| ◦ | `conversational-recommender`<br>Conversational recommender | concept | 25, 26 | Because of the back-and-forth dialogue, most knowledge-based systems work as conversations with the user. | This dialogue makes most knowledge-based systems conversational recommenders |  |
| ★ | `knowledge-based-strengths`<br>Strengths of knowledge-based systems | concept | 28 | No cold start, easy to explain, handles strict rules like legal requirements, reacts instantly to changed wishes, suits high-stakes decisions. | Strengths: no cold start, transparency, hard constraints and deterministic rules, immediate response to changing preferences, high-stakes complex decisions |  |
| ★ | `knowledge-based-weaknesses`<br>Weaknesses of knowledge-based systems | concept | 29 | Experts must build and maintain the rules, the system cannot capture taste, and it does not learn from other users. | Weaknesses: knowledge-acquisition bottleneck; not about taste; no learning from population behaviour unless combined with other methods |  |
| ◦ | `knowledge-acquisition-bottleneck`<br>Knowledge-acquisition bottleneck | concept | 29, 32, 33, 34 | Writing and maintaining all the rules and similarity measures needs costly expert effort. | Knowledge-acquisition bottleneck: experts and knowledge engineers build and maintain rules and similarity metrics |  |
| ★ | `hybrid-recommender`<br>Hybrid recommender | method | 31 | Combine two or more recommendation methods so each covers the other's weak spots. | Hybrid recommender system | ws5 p4,5,18 |
| ★ | `burke-hybrid-taxonomy`<br>Burke's hybrid taxonomy | concept | 31 | A known classification of ways to combine recommenders: weighted, switching, cascade and feature augmentation. | Burke's taxonomy of hybrid designs (weighted, switching, cascade, feature augmentation) | ws5 p6,18 |
| ◦ | `learning-knowledge`<br>Learning the knowledge | method | 32, 33, 34 | Reduce expert effort by learning utility weights, similarity weights or constraints from interaction logs and data. | Learn MAUT weights or similarity weights from interaction logs; learn constraints from data (data mining, knowledge mining) |  |
| ◦ | `knowledge-graph-embeddings`<br>Knowledge graphs and embeddings | data | 32, 33, 34 | Store knowledge as a graph of connected facts, turn it into numeric vectors with deep learning, and combine with other data. | Encode knowledge in knowledge graphs; encode with Deep Learning models; embeddings combined with other information |  |
| ◦ | `llm-knowledge-based`<br>LLMs with knowledge-based engines | method | 35 | A language model handles the conversation and explanations, while a rule engine or catalogue search keeps recommendations factual. | LLMs for requirement elicitation and explanation; constraint solvers or retrieval over a product catalogue keep recommendations grounded (cf. RAG) |  |

Notes:
- `attribute-similarity`: ws_2026_6.pdf: Text extraction gave 'sim(C, Q) = wa · sima(C, Q)' with subscript 'a∈AQ'; the summation sign was not extracted and is reconstructed. Whether a normalizing denominator is shown could not be verified because the formula is not rendered as an image.
- `hybrid-recommender`: ws_2026_5.pdf: Page 4 lists the weaknesses per approach: collaborative filtering (cold start for users and items, sparsity, popularity bias, poor handling of outlier users, no item knowledge); content-based (user cold start, overspecialization and no serendipity, depends on attribute quality); knowledge-based (personalizes poorly over time). Page 5: hybrids can also combine several models of the same type.
- `burke-hybrid-taxonomy`: ws_2026_5.pdf: Key takeaways: the taxonomy is not exhaustive; the best real-world systems mix ideas from several types.
- `llm-knowledge-based`: ws_2026_4.pdf: Diagram (embedded image) shows lanes User / LLM layer / Knowledge-based engine: request, parse to constraints, filter catalog, matches found?, diagnose conflicts (minimal relaxations) or rank items (utility or similarity), ask to relax / present and explain, critique or accept, decision.

### ws_2026_5: Hybrid Recommendation Systems

*How to combine collaborative, content-based and knowledge-based recommenders into hybrid systems, following Burke's seven hybrid types and the ensemble/monolithic/mixed designs.* · 18 pages · 20 concepts (17 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ★ | `cold-start`<br>Cold start | concept | 4, 10, 17 | New users or new recipes have no history yet, so methods that learn from past ratings cannot help them. | Cold-start problem (new user / new item) | ws3 p19,20,21,22,23,24; ws4 p7,28 |
| ★ | `hybrid-recommender`<br>Hybrid recommender | method | 4, 5, 18 | Combine two or more recommendation methods so each covers the other's weak spots. | Hybrid recommender system | ws4 p31 |
| ★ | `burke-hybrid-taxonomy`<br>Burke's hybrid taxonomy | concept | 6, 18 | A known classification of ways to combine recommenders: weighted, switching, cascade and feature augmentation. | Burke's taxonomy of hybrid designs (weighted, switching, cascade, feature augmentation) | ws4 p31 |
| ★ | `top-level-hybrid-designs`<br>Three top-level hybrid designs | concept | 5 | Hybrids fall into three broad designs: combining finished recommenders' outputs, building one merged algorithm, or showing several recommenders' results side by side. | Top-level designs: Ensemble, Monolithic, Mixed (core idea, change in existing recommenders, output) |  |
| ★ | `ensemble-hybrid`<br>Ensemble hybrid | method | 5, 8, 14, 18 | Several existing recommenders run as black boxes and their outputs are combined into one score or ranking. | Ensemble design: combine outputs of recommenders used as black boxes; output is one combined score or ranking |  |
| ★ | `monolithic-hybrid`<br>Monolithic hybrid | method | 5, 14, 15, 16, 18 | A single integrated algorithm is built that uses several kinds of data, changing or merging the original components. | Monolithic design: one integrated algorithm built from several data types; components are changed or merged; one combined score |  |
| ★ | `parallel-hybrid-design`<br>Parallel ensemble design | method | 6, 8, 9, 10 | Several recommenders work on the same input at the same time and their predictions are combined at the end. | Parallel design: Recommender 1..q receive the input, predictions P1..Pq go to a COMBINE step |  |
| ★ | `sequential-hybrid-design`<br>Sequential ensemble design | method | 6, 8, 11, 12, 13, 14 | Recommenders run one after another, each using the previous one's output, before the results are combined. | Sequential design: Recommender 1 -> Recommender 2 -> ... -> Recommender q -> COMBINE, with the input and earlier predictions also passed along |  |
| ★ | `weighted-hybrid`<br>Weighted hybrid | method | 6, 9 | The final prediction adds up the predictions of several recommenders, each multiplied by a weight learned from past ratings. | Weighted (parallel): weighted sum of component predictions; weights learned on held-out ratings by linear regression optimizing MSE or MAE with weight regularization; components then retrained on all data |  |
| ◦ | `homogeneous-heterogeneous-hybrids`<br>Homogeneous vs. heterogeneous data sources | data | 9 | A hybrid can combine different models on the same ratings data, or models that each use a different kind of data. | Data Sources for Hybrids: homogeneous (different collaborative models or matrix factorization variants on the same ratings matrix) vs. heterogeneous (e.g. collaborative + content-based, collaborative + knowledge-based) |  |
| ★ | `switching-hybrid`<br>Switching hybrid | method | 6, 10 | The system picks one recommender depending on the situation, for example a knowledge-based one until enough ratings exist. | Switching (parallel): model selection; cold start: use knowledge-based or content-based recommender while ratings are scarce, switch to collaborative as ratings accumulate (Zanker and Jessenitschnig 2009) |  |
| ◦ | `bucket-of-models`<br>Bucket of models | method | 10 | Several models are trained for the same recommendation task, possibly on different parts or kinds of data, and the system chooses among them. | Bucket of Models: several models trained for the same task, on a subset of the training data or on heterogeneous data (user-item ratings and item content) |  |
| ★ | `cascade-hybrid`<br>Cascade hybrid | method | 6, 11, 12, 13 | A first recommender roughly ranks and filters items, then a second one refines the order, for example by breaking ties. | Cascade (sequential): successive refinement; EntreeC: knowledge-based stage groups items into buckets, collaborative stage ranks within each bucket (Burke 2002) |  |
| ★ | `boosting-for-cf`<br>Boosting for collaborative filtering | method | 12, 13, 18 | Models are trained one after another on resampled ratings, giving badly predicted ratings more weight each round, then combined. | Boosting adapted from AdaBoost: sample user-item matrix with replacement, equal initial weights 1/N, train model h_t, weighted error eps_t, well-predicted ratings lose weight and poorly predicted gain weight, repeat T times, combine h_1..h_T (Bar et al. 2013) |  |
| ★ | `feature-augmentation-hybrid`<br>Feature augmentation hybrid | method | 6, 14 | One recommender's output is turned into extra input features for the next recommender, similar to stacking. | Feature Augmentation (sequential), similar to stacking in classification; examples: Libra (Amazon related authors/titles as features for a naive Bayes content classifier), pseudo-ratings (content-based model densifies ratings matrix, inferred ratings weighted less), GroupLens filterbots (artificial users generating ratings) |  |
| ★ | `meta-level-hybrid`<br>Meta-level hybrid | method | 6, 15 | The whole model learned by one recommender, such as word profiles of users, becomes the input for a second recommender. | Meta-Level (monolithic), collaboration via content: model of RS 1 is input to RS 2; Pazzani's system represents users by vectors of discriminative words, finds peer groups, collaborative RS 2 predicts ratings from these peer groups |  |
| ★ | `feature-combination-hybrid`<br>Feature combination hybrid | method | 6, 16 | Data from several sources is merged into one shared representation, and a single algorithm learns from all of it. | Feature Combination (monolithic): RIPPER classifier on content features augmented with collaborative information; ratings grouped by genre or keyword columns added to the ratings matrix (m x (n+d)); joint objective J = Collaborative + beta * Content + Regularization |  |
| ★ | `mixed-hybrid`<br>Mixed hybrid | method | 5, 6, 17 | Results from several recommenders are shown together in the display rather than merged into one score. | Mixed: recommendations combined in presentation, not by merging scores; suits composite items (personalized TV schedule; tourism bundles kept consistent by constraint satisfaction) |  |
| ★ ⚠ | `bias-variance-ensembles`<br>Bias-variance view of ensembles | concept | 18 | Ensemble theory carries over to recommenders: averaging-style methods reduce random error, boosting reduces systematic error, with some adaptation needed. | Bias-variance decomposition applies to collaborative filtering; bagging and randomness injection reduce variance, boosting reduces bias; need adapting because training and test entries are not cleanly separated |  |
| ◦ | `real-world-hybrids`<br>Real-world hybrids mix types | other | 5, 18 | The best real systems, such as the Netflix Prize winners, combine ideas from several hybrid types rather than following one. | Netflix Prize winning ensembles; taxonomy not exhaustive |  |

Notes:
- `ensemble-hybrid`: ws_2026_5.pdf: Key takeaways (p.18): what decides ensemble vs. monolithic is whether the component recommenders can be used unchanged. Page 14: feature augmentation approaches are mostly ensembles. Both Netflix Prize winners were ensembles (p.5).
- `monolithic-hybrid`: ws_2026_5.pdf: Meta-level (p.15) and feature combination (p.16) are labelled monolithic; feature augmentation becomes monolithic when the downstream model must be modified (p.14).
- `parallel-hybrid-design`: ws_2026_5.pdf: Page 8 is a figure (parallel and sequential designs) attributed to Aggarwal's Recommender Systems book; read from the embedded image.
- `sequential-hybrid-design`: ws_2026_5.pdf: Page 8 figure read from the embedded image.
- `bucket-of-models`: ws_2026_5.pdf: Presented as a form of switching; the slide does not state the selection rule.
- `cascade-hybrid`: ws_2026_5.pdf: The first stage takes priority; the second stage is cheap because it only searches a small set of items.
- `boosting-for-cf`: ws_2026_5.pdf: Page 13 is a figure (read from the embedded image) showing the four-step loop: rating matrix, sample, train model, update weights, then ensemble after T rounds. Placed under the Cascade heading in the deck.
- `feature-augmentation-hybrid`: ws_2026_5.pdf: Mostly ensembles; monolithic when the downstream model must be modified. Reference: Mooney and Roy 2000.
- `meta-level-hybrid`: ws_2026_5.pdf: Page 15 includes an image table of user word weights (users Sayani, John, Mary, Peter, Jack; words beef, roasted, lamb, fried, eggs), read from the embedded image. Reference: Pazzani 1999.
- `feature-combination-hybrid`: ws_2026_5.pdf: The slide text prints the objective as 'Collaborative + ·betaContent + Regularization' (the word 'beta' appears literally); rendered here as beta * Content. Performance of RIPPER depends on hand-picked features. Reference: Basu, Hirsh and Cohen 1998.
- `mixed-hybrid`: ws_2026_5.pdf: Eases the new-item problem, but conflicts must be resolved when there are more candidates than slots; often paired with knowledge-based components. References: Burke et al. 1997 (FindMe); Zanker et al. 2007.
- `bias-variance-ensembles`: ws_2026_5.pdf: Appears only on the Key takeaways slide; bagging and randomness injection are not explained elsewhere in this deck. Importance set to core only because of the summary-slide rule.

### ws_2026_6: Explanations for Recommendations

*What explanations for recommendations are, which goals they serve, and what different recommender algorithms (constraint-based, case-based, collaborative) can explain.* · 24 pages · 30 concepts (29 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ◦ | `attribute-similarity`<br>Attribute similarity | method | 20 | Compare two items attribute by attribute, weight each attribute, and add the results into one similarity. | Weighted attribute similarity sim(C,Q) = Σ w_a · sim_a(C,Q) | ws4 p16 |
| ◦ | `kinds-of-explanation`<br>Four kinds of explanation | concept | 4 | There is no single theory of explanation; one classification splits explanations into functional, causal, intentional and scientific kinds. | Four Kinds of Explanation (Brewer, Chinn and Samarapungavan 1998): explanation type, primary focus, typical recommender paradigm |  |
| ◦ | `functional-explanation`<br>Functional explanation | concept | 4 | Explains a recommendation by how useful the item is and how well it matches the user's stated requirements. | Functional: item utility and requirement matching; typical of knowledge-based and constraint-based systems |  |
| ◦ | `causal-explanation`<br>Causal explanation | concept | 4 | Explains a recommendation by what directly triggered it, such as the user's past actions. | Causal: direct triggers and past user actions; typical of content-based and session-based systems |  |
| ◦ | `intentional-explanation`<br>Intentional explanation | concept | 4 | Explains a recommendation through people's goals, preferences and social behaviour, such as what similar users liked. | Intentional: goals, preferences, and social behavior; typical of collaborative filtering and social recommenders |  |
| ◦ | `scientific-explanation`<br>Scientific explanation | concept | 4 | Explains a recommendation through general laws, rules or statistical models behind it. | Scientific: general laws, rules, and statistical models; typical of model-based and rule-based systems |  |
| ★ | `pragmatic-explanation-definition`<br>Pragmatic definition of explanation | concept | 5, 6, 7 | An explanation is extra information about a recommendation that is delivered together with it. | Explanation is information about the recommendation being made, sent along with the recommendation |  |
| ★ | `provider-vs-consumer-purpose`<br>Seller vs. buyer purposes | concept | 5, 6, 7, 24 | Sellers want explanations that convince people to buy, while buyers want reasons that justify a good decision. | Communicate Purpose: provider and consumer use explanations for different ends; goals must be specified by comparing recommended items and explanations in several aspects |  |
| ★ | `explanation-goals`<br>Goals of explanations | concept | 8, 9, 10, 11, 12, 13, 14 | A list of ten things an explanation can aim for, such as transparency, trust, persuasion, better decisions or saving time. | Goals of Explanations (Tintarev and Masthoff 2011): Transparency, Validity, Trustworthiness, Persuasiveness, Effectiveness, Efficiency, Satisfaction, Relevance, Comprehensibility, Education |  |
| ★ | `transparency`<br>Transparency | concept | 8, 9, 10, 11, 12, 13, 14, 21 | The explanation shows how the system reached the recommendation so the user can correct wrong assumptions. | Transparency goal |  |
| ◦ | `validity`<br>Validity | concept | 8, 12, 13, 14 | The explanation lets users check whether a recommendation really fits their needs, for example by comparing wanted and offered features. | Validity goal |  |
| ★ | `trustworthiness`<br>Trustworthiness | concept | 8, 9, 10, 11, 12, 13, 14 | The explanation reduces the user's uncertainty about how good a recommendation is. | Trustworthiness goal (trust) |  |
| ★ | `persuasiveness`<br>Persuasiveness | concept | 8, 9, 10, 11, 12, 13, 14, 21, 22, 24 | The explanation tries to change what the user decides to buy. | Persuasiveness goal (persuasion) |  |
| ◦ | `effectiveness`<br>Effectiveness | concept | 8, 12, 13, 14, 22 | The explanation helps users make better decisions. | Effectiveness goal |  |
| ◦ | `efficiency`<br>Efficiency | concept | 8, 12, 13, 14 | The explanation cuts the time or mental effort a user needs to decide. | Efficiency goal |  |
| ◦ | `satisfaction`<br>Satisfaction | concept | 8, 12, 13, 14 | The explanation makes the whole experience of using the recommender more pleasant. | Satisfaction goal |  |
| ◦ | `relevance`<br>Relevance | concept | 8 | The explanation tells the user why the system needs more information from them. | Relevance goal |  |
| ◦ | `comprehensibility`<br>Comprehensibility | concept | 8, 12, 13, 14 | The explanation connects the system's concepts to what the user already knows. | Comprehensibility goal |  |
| ◦ | `education`<br>Education | concept | 8, 12, 13, 14 | The explanation teaches users about the product domain so they can rethink what they want. | Education goal |  |
| ★ | `goal-interactions`<br>Interactions between explanation goals | concept | 9, 10, 11, 24 | Explanation goals affect each other, so designers must choose which goals to serve and check the effect on the others. | Goals affect each other (transparency builds trust, persuasion can erode it); best practice: which goals should explanations serve, what are their effects on all other goals; one explanation can serve several goals at once |  |
| ◦ | `context-sensitive-explanations`<br>Explanations are context-sensitive | concept | 9, 10, 11 | A good explanation depends on what is explained, the goals of both sides, what the receiver knows, and the conversation so far. | Explanations are Context-Sensitive: what is being explained, goals of sender and receiver, a model of the receiver, current state of the conversation |  |
| ★ | `explanations-grounded-in-algorithms`<br>Explanations depend on the algorithm | concept | 12, 13, 14, 24 | What a system can explain depends on how it recommends; traceable reasoning allows logical arguments, otherwise it can point to past success. | Explanations Are Grounded in Algorithms: traceable conclusion gives a logical argument; otherwise point to past track record |  |
| ★ | `cf-explanations`<br>Explanations in collaborative filtering | concept | 12, 13, 14, 21 | Collaborative filtering explains its word-of-mouth process: where ratings came from, who the similar users are, and how much they agree. | CF explains its word-of-mouth process: ratings (explicit or inferred, influence, variance), neighbours (who they are), combining ratings (how many neighbours rated, rating variance as reliability); goal coverage table for the collaborative approach |  |
| ★ | `explanation-interface-design`<br>Explanation interface design | concept | 21, 22, 24 | How an explanation is shown matters: too much detail or a poor interface can confuse users and do worse than no explanation. | Choosing the right level of detail (showing the actual algorithm confuses users); badly designed interfaces or too much information do worse than no explanation; explanation interfaces need careful design |  |
| ★ | `herlocker-cf-explanation-study`<br>Herlocker et al. CF explanation study | other | 22 | A MovieLens study of 21 explanation interfaces found a histogram of neighbours' ratings worked best, and explanations persuaded without improving decisions. | Herlocker et al. (2000), 21 explanation UIs for MovieLens: histogram of neighbours' ratings best, past-accuracy statements second, content-based arguments did well, critics/authorities did not help, persuasion without improved effectiveness |  |
| ★ | `constraint-based-explanations`<br>Explanations in constraint-based recommenders | concept | 16, 17, 18, 19 | Rule-based systems can explain recommendations by showing which rules link the chosen options to the user's wishes. | Explanations in constraint-based recommenders; car configuration example: packages (business, recreation), configuration (GSM radio, sensor, video, coupling device), functions (free-hand communication, easy parking, towing) linked by constraints |  |
| ◦ | `why-and-how-questions`<br>Why and How questions | concept | 16, 20 | Two classic questions explanations answer: why the system needs some information, and why a proposed solution is good for the user. | Why: why does the system need this piece of information from me? How: why is this proposed solution good for me? |  |
| ★ | `explaining-unsatisfiable-requests`<br>Explaining unsatisfiable requests | concept | 19, 20 | When no product fits all wishes, the system names the conflicting or unmet requirements and suggests the smallest changes that would work. | Unsatisfiable customer request inconsistent with constraints (towing -> recreation package, recreation package -> not sensors); relax the request; case-based: name violated requirements and suggest minimal changes producing matches |  |
| ★ | `case-based-explanations`<br>Explanations in case-based recommenders | concept | 20 | Case-based systems explain by comparing a product with the user's requirements: which are met, by how much, and which mattered most. | Case-based recommenders: Why-questions answered by comparing product with requirements; how far each value exceeds or falls short; which attributes were weighted most heavily |  |
| ★ ⚠ | `preferences-shaped-by-explanations`<br>Explanations shape preferences | concept | 24 | Because customers' preferences are not fixed, explanations can change what they want, for better decisions or for manipulation. | Customers' preferences are not stable, so explanations can shape what they want; can support good decisions or be misused to push buyers toward what benefits only the seller |  |

Notes:
- `pragmatic-explanation-definition`: ws_2026_6.pdf: Pages 5, 6 and 7 have identical extracted text (incremental build of one slide); any differences are graphical only.
- `provider-vs-consumer-purpose`: ws_2026_6.pdf: Conclusions (p.24): explanations can support good decisions or be misused to push buyers toward what benefits only the seller.
- `transparency`: ws_2026_6.pdf: Transparency builds trust (p.9-11); in CF it is reached by showing the computation of the prediction (p.12-14); explaining CF's word-of-mouth process improves transparency (p.21).
- `validity`: ws_2026_6.pdf: Not reached by the collaborative approach according to the p.12-14 table.
- `trustworthiness`: ws_2026_6.pdf: Transparency builds trust while persuasion can erode it (p.9-11). Not reached by CF according to p.12-14 table.
- `persuasiveness`: ws_2026_6.pdf: CF reaches it via recommendations (p.12-14); CF explanations persuade (p.21); Herlocker et al. found explanations persuaded without improving effectiveness (p.22).
- `effectiveness`: ws_2026_6.pdf: CF reaches it only as a side effect (p.12-14).
- `efficiency`: ws_2026_6.pdf: CF reaches it by reducing the number of recommendations (p.12-14).
- `satisfaction`: ws_2026_6.pdf: The CF table entry reads 'no intentionally'.
- `relevance`: ws_2026_6.pdf: Absent from the collaborative-approach table on p.12-14. Closely related to the 'Why' question of constraint-based recommenders (p.16), though the deck does not link them explicitly.
- `comprehensibility`: ws_2026_6.pdf: Not reached by CF according to p.12-14 table.
- `education`: ws_2026_6.pdf: Not reached by CF according to p.12-14 table.
- `goal-interactions`: ws_2026_6.pdf: Pages 9-11 have identical extracted text (incremental build of one slide).
- `cf-explanations`: ws_2026_6.pdf: Table on p.12-14 (identical extracted text across the three pages): Transparency via computation of the prediction; Validity no; Trustworthiness no; Persuasiveness via recommendations; Effectiveness as a side effect; Efficiency by reducing the number of recommendations; Satisfaction no intentionally; Comprehensibility no; Education no. Column alignment confirmed with raw/table text extraction.
- `constraint-based-explanations`: ws_2026_6.pdf: Page 16 contains a constraint network figure (packages, configuration, functions with constraints C_b,g, C_g,f, C_b,r,s, C_v,s,e, C_r,v, C_r,c, C_c,t) from Jannach et al. 2011, read from the embedded image. Page 18 example explanation: towing supported by coupling device in recreation package; hands-free by GSM radio in business package; easy parking by video camera in recreation package.
- `why-and-how-questions`: ws_2026_6.pdf: Page 20 applies Why-questions to case-based recommenders.
- `explaining-unsatisfiable-requests`: ws_2026_6.pdf: Constraint arrows and negation on p.19 were extracted as unreadable glyphs; reconstructed as implication and negation from context.
- `case-based-explanations`: ws_2026_6.pdf: Page 20 includes an image of a digital camera catalogue (p1-p8 with price, mpix, opt-zoom, LCD-size, movies, sound, waterproof), read from the embedded image.
- `preferences-shaped-by-explanations`: ws_2026_6.pdf: Appears only on the conclusions slide; core assigned because of the summary-slide rule.

### ws_2026_7: Attacks on Recommender Systems

*How fake ratings and fake user profiles manipulate recommender systems, the main attack types, how such attacks are detected, and how to build recommenders that resist them.* · 18 pages · 39 concepts (39 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ★ | `shilling-attack`<br>Shilling attack | method | 4, 5, 6 | Attackers create many fake user accounts that submit ratings in order to steer what a recommender suggests. | Shilling attack: injection of many fake user profiles (called shills) into an open rating platform to modify ratings |  |
| ★ | `push-attack`<br>Push attack | method | 4, 7, 9, 18 | A fake-rating attack that makes a chosen item look better so that it gets recommended more often. | Push attack: inflates an item's ratings; target item gets the maximum rating r_max; successful push gives positive prediction shift |  |
| ★ | `nuke-attack`<br>Nuke attack | method | 4, 7, 9, 18 | A fake-rating attack that makes a competitor's item look worse so that it gets recommended less often. | Nuke attack: lowers an item's ratings; target item gets the minimum rating r_min; successful nuke gives negative prediction shift; nuke attacks are easier to carry out than push attacks |  |
| ◦ | `attack-efficiency-and-knowledge`<br>Attack efficiency and knowledge | concept | 5, 9 | Attacks are compared by how few fake accounts they need and by how much the attacker must know about existing ratings. | Shilling attack properties: Efficiency (how few fake profiles are needed; efficient attacks are harder to detect) and Knowledge (low-knowledge vs high-knowledge attacks about the rating distribution) |  |
| ★ | `naive-attack`<br>Naive attack | method | 5 | A crude attack where fake accounts rate only the target item; it is easy to spot and barely affects neighbour-based methods. | Naive attack: fake profiles rate only the target item; easy to spot, barely affect neighborhood methods |  |
| ★ | `complex-attack`<br>Complex (correlation-copying) attack | method | 6 | Fake accounts copy realistic rating patterns so they look similar to real users, letting a few of them shift predictions a lot. | Complex attack: fake profiles copy real correlations between items, become close neighbors of real users and modify neighborhoods used for rating prediction |  |
| ★ | `algorithm-vulnerability`<br>Vulnerability depends on the base algorithm | concept | 6, 9, 10 | Some recommendation methods are easier to fool than others: user-based ones most, item-based and model-based ones less, knowledge-based hybrids least. | User-based CF much easier to attack than item-based CF (item-based predicts from the target user's own ratings); model-based methods (clustering, PCA, LSA, association rules) generally more robust; hybrids using external domain knowledge even more robust |  |
| ★ | `filler-items`<br>Filler items and target item | concept | 7, 9 | Fake profiles also rate other items, called fillers, to look realistic, while giving the attacked item the highest or lowest rating. | Filler items (other rated items in a fake profile); target item rated r_max (push) or r_min (nuke) |  |
| ★ ⚠ | `prediction-shift`<br>Prediction shift | metric | 7 | How much, on average, an attack changes the predicted rating of the targeted item for test users. | Prediction shift (Δ): average change in predicted rating for the target items across test users; positive for successful push, negative for successful nuke |  |
| ★ ⚠ | `hit-ratio`<br>Hit-ratio | metric | 7 | The share of users who find the targeted item in their top-k list of recommendations. | Hit-ratio: fraction of users who get the target item in their top-k list; closer to user experience; plotted before and after the attack against recommendation-list length |  |
| ◦ | `random-attack`<br>Random attack | method | 9 | Fake accounts give filler items random ratings around the overall average rating; cheap but weak. | Random attack: fillers rated with random values around the global mean rating; knowledge needed: low; best suited for: weak overall |  |
| ◦ | `average-attack`<br>Average attack | method | 9, 17 | Each filler item gets its own average rating, which makes fake accounts look realistic but requires knowing those averages. | Average attack: each filler gets that item's own mean rating; knowledge needed: high (per-item means); best suited for user-based CF; association rules are robust to it under 15% attack size |  |
| ◦ | `bandwagon-attack`<br>Bandwagon attack | method | 9 | Fake accounts give top ratings to widely liked popular items and random ratings to other fillers. | Bandwagon attack: widely liked popular items get r_max, other fillers random; knowledge needed: low (popularity is public); user-based CF, nearly as good as average attack |  |
| ◦ | `popular-attack`<br>Popular attack | method | 9 | Popular items get the lowest or near-lowest rating depending on their average, which widens the gap to the target item. | Popular attack: popular items get r_min or r_min + 1 depending on their average; knowledge needed: medium; push (can be adapted to nuke) |  |
| ◦ | `love-hate-attack`<br>Love/Hate attack | method | 9 | The target item gets the lowest rating and every filler gets the highest; very cheap, but only works against user-based methods. | Love/Hate attack: target gets r_min, all fillers get r_max; knowledge needed: very low; nuke, user-based only, useless against item-based |  |
| ◦ | `reverse-bandwagon-attack`<br>Reverse bandwagon attack | method | 9 | Widely disliked items get low ratings together with the target item, dragging the target down. | Reverse bandwagon attack: widely disliked items get low ratings along with the target; knowledge needed: low; nuke against item-based CF |  |
| ◦ | `probe-attack`<br>Probe attack | method | 9 | The attacker asks the recommender questions using a starter profile to learn realistic ratings for the fake accounts. | Probe attack: learns realistic filler ratings by querying the recommender with a seed profile; knowledge needed: medium; less conspicuous attacks |  |
| ◦ | `segment-attack`<br>Segment attack | method | 9, 17 | Fake accounts give top ratings to items in the target's genre and the lowest rating to all other fillers. | Segment attack: items in the target's genre get r_max, other fillers r_min; knowledge needed: low (genre is common knowledge); push against item-based CF, also works on user-based; association rules remain vulnerable to it |  |
| ◦ | `favorite-item-attack`<br>Favorite item attack | method | 10 | An attack aimed at one single user, mainly useful as a theoretical upper limit on what attacks can achieve. | Favorite item attack: aimed at a single user; theoretical upper bound on attack success |  |
| ◦ | `popular-page-attack`<br>Attacks on implicit feedback (popular page attack) | method | 10 | When a system learns from clicks, attackers fake actions, for example bots visiting the target page together with popular pages. | Implicit feedback attacks: injection of fake actions (e.g. clicks); popular page attack: crawlers visit the target page together with popular pages |  |
| ★ | `attack-detection`<br>Attack detection | concept | 12, 13, 14, 18 | Spotting fake accounts by looking for unusual behaviour, either one profile at a time or as suspiciously similar groups. | Attacker profile detection using features that flag unusual behavior; individual vs group detection; relies on fake profiles being very similar to each other and different from real users |  |
| ◦ | `detection-evaluation`<br>Evaluating detectors (precision vs recall) | metric | 12 | Detectors are judged by how many fakes they catch versus how many real users they wrongly remove. | Precision/recall trade-off; evaluated with precision and recall, ROC curves, or change in error (MAE) after suspect profiles are removed |  |
| ◦ | `supervised-vs-unsupervised-detection`<br>Supervised vs unsupervised detection | method | 12, 13 | Detectors either follow hand-made rules or learn from examples of known attacks; learned ones work better but need labelled examples. | Unsupervised (heuristic rules) vs supervised (classifiers trained on known attacks); supervised versions add WDMA, WDA, a modified similarity measure and model-specific features; among kNN, C4.5 and SVM classifiers, SVM performed best |  |
| ◦ | `npd-feature`<br>NPD | method | 13 | Measures how many of the system's predictions change when one particular user is removed. | NPD: how many predictions change when the user is removed |  |
| ◦ | `dd-feature`<br>DD | method | 13 | Measures how much a user's ratings disagree, on average, with each item's typical rating. | DD: the user's average disagreement with item means |  |
| ◦ | `rdma-feature`<br>RDMA | method | 13 | Like DD, but disagreements on rarely rated items count more. | RDMA: like DD, weighted by inverse item frequency so rare items count more |  |
| ◦ | `rating-standard-deviation-feature`<br>Rating standard deviation | method | 13 | Fake accounts tend to have little variety in their ratings because their filler ratings repeat the same values. | Standard deviation of the user's ratings: low for fake profiles because fillers repeat the same values |  |
| ◦ | `sn-feature`<br>SN (neighbour similarity) | method | 13 | The average similarity of a user to their closest neighbours; coordinated fake accounts score high. | SN: average similarity to the top-k neighbors, high for coordinated fakes |  |
| ◦ | `plsa-clustering-detection`<br>PLSA clustering detection | method | 14 | Groups users into clusters and flags the most tightly packed cluster as fake. | PLSA clustering: the cluster with the smallest Mahalanobis radius (the tightest) is flagged as fake |  |
| ◦ | `pca-attack-detection`<br>PCA-based attack detection | method | 14 | Breaks users' rating patterns into main components and flags users with very small weights on the least important components. | PCA: users with small coefficients in the smallest eigenvectors of the user covariance matrix are flagged |  |
| ◦ | `unrap`<br>UnRAP | method | 14 | First finds the item most likely under attack using a score borrowed from biclustering, then widens the set of suspected fake users. | UnRAP: uses an H_v-score adapted from biclustering to find the target item, then widens the set of suspected users |  |
| ★ | `online-attack-detection`<br>Online detection at recommendation time | method | 14, 16 | When recommending, split a user's neighbours into two groups and drop the suspicious group if they strongly disagree about the target item. | Online detection: active user's neighborhood split into two clusters; if the target item's average rating differs a lot, the cluster with lower variance is removed; detects attacks and produces recommendations |  |
| ◦ | `captcha-defense`<br>CAPTCHAs | method | 16 | Requiring a human check at sign-up makes it expensive to create the thousands of fake accounts an attack needs. | CAPTCHAs make injecting thousands of fake profiles expensive |  |
| ◦ | `social-trust-influence-limiter`<br>Social trust and influence limiter | method | 16 | Real users rarely choose to trust fake accounts, so each user's influence can be weighted by a reputation score. | Social trust; influence limiter weights each user by a reputation score |  |
| ◦ | `cluster-based-neighborhood-defense`<br>Clustering in neighbourhood methods | method | 16 | Recommending from averaged group profiles traps fake accounts in one group, which limits their influence. | Clustering in neighborhood methods: recommendations from aggregated cluster profiles; fake profiles end up in one cluster |  |
| ◦ | `association-rules-robustness`<br>Association rules as a robust recommender | method | 10, 17 | Recommenders built on 'people who liked X also liked Y' rules resist average attacks below 15% attack size, but not segment attacks. | Association rules: model-based, robust to average attacks under 15% attack size, still vulnerable to segment attacks |  |
| ★ | `robust-matrix-factorization`<br>Robust matrix factorization | method | 17 | A matrix factorization variant that limits how much very large errors can pull the model, so outlying fake ratings cannot dominate. | Robust matrix factorization: errors larger than a threshold Δ are damped; in the gradient updates \|e_ij\| is capped at Δ; only works when fake profiles are a small fraction of the data |  |
| ◦ | `robust-regression`<br>Robust regression | other | 17 | Named by the slides as a direction for future research on making recommenders resistant to attacks. | Robust regression (suggested future research direction) |  |
| ★ | `attack-defense-arms-race`<br>Attack and defence arms race | concept | 18 | Protecting recommenders never ends: attackers keep inventing new tricks, such as hiding attacks or targeting the detection rules themselves. | Defending recommender systems is an ongoing arms race (attack obfuscation, targeting detection criteria) |  |

Notes:
- `naive-attack`: ws_2026_7.pdf: Example is an embedded image (extracted and read): real users John, Sayani, Mary, Alice, Bob, Carol on items 1-5, plus Fake-1..Fake-5 that rate only item 3 (6 or 7).
- `complex-attack`: ws_2026_7.pdf: Example is an embedded image (extracted and read): same real users as p5, but Fake-1..Fake-5 now rate all five items, with 6 or 7 on item 3.
- `prediction-shift`: ws_2026_7.pdf: Single slide; rated core because it is one of only two impact measures taught. The Δ symbol is missing from plain-text extraction and was recovered from the PDF content stream (math font glyph code 1).
- `hit-ratio`: ws_2026_7.pdf: Single slide; rated core because it is one of only two impact measures taught.
- `supervised-vs-unsupervised-detection`: ws_2026_7.pdf: WDMA and WDA are named but not defined on the slide.
- `npd-feature`: ws_2026_7.pdf: Abbreviation is not expanded on the slide.
- `dd-feature`: ws_2026_7.pdf: Abbreviation is not expanded on the slide.
- `rdma-feature`: ws_2026_7.pdf: Abbreviation is not expanded on the slide.
- `sn-feature`: ws_2026_7.pdf: Abbreviation is not expanded on the slide.
- `captcha-defense`: ws_2026_7.pdf: The slide sentence 'Attacks often require fake profiles equal to 3–5' is cut off in the PDF itself (no unit or continuation exists in the content stream).
- `robust-matrix-factorization`: ws_2026_7.pdf: The threshold symbol Δ is missing from plain-text extraction and was recovered from the PDF content stream (same math glyph as prediction shift).

### ws_2026_8: Latent Variables in User-Item Matrices

*Why sparse user-item rating matrices are a problem for neighbourhood methods and how dimensionality reduction (PCA, SVD, truncated SVD) turns them into dense latent representations.* · 12 pages · 12 concepts (10 first introduced here)

| | Concept | Type | Pages | Plain summary | Technical term | Also in |
|---|---|---|---|---|---|---|
| ★ | `data-sparsity`<br>Sparsity of interaction data | data | 4, 7, 10, 12 | Most people have rated only a tiny share of products, so the ratings table is mostly empty. | Sparsity of interaction data (the item-user-matrix) | ws1 p24,26,27,28 |
| ★ | `dimensionality-reduction`<br>Latent factors (dimensionality reduction) | method | 8, 9, 10, 11, 12 | Replace the huge, mostly empty ratings table with a small number of hidden traits that describe people and products. | Dimensionality reduction; surface features substituted by Latent Factors | ws1 p26,27,28 |
| ★ | `ir-analogy`<br>Links between recommenders and information retrieval | concept | 4, 5, 7 | Ideas from search engines carry over: items behave like words in documents, so tricks like idf and TF-IDF suggest solutions. | Links from Recommender Systems to IR: items behave like tokens in documents; idf analogy gives inverse user frequency; comparison to TF-IDF / one-hot encoding in retrieval |  |
| ◦ | `item-popularity-long-tail`<br>Item popularity (short head and long tail) | data | 4 | A few items get most of the interactions while most items get almost none; in the example the top 20% get 83%. | Item popularity: short head (top 20% of items) vs long tail (remaining 80%); concentration of interactions, Gini = 0.79 |  |
| ★ | `inverse-user-frequency`<br>Inverse user frequency | method | 5 | Gives items rated by few users more weight, the same way search engines give rare words more weight. | Inverse user frequency (analogy to idf): w_j = log(m / m_j), with m users and m_j users rating item j |  |
| ★ | `iuf-weighted-user-similarity`<br>User similarity weighted by inverse user frequency | method | 5 | Compares two users' ratings, counting agreement on rarely rated items more than agreement on popular ones. | Similar Users with Inverse User Frequency: sim(u,v) = Σ_{i∈I_uv} w_i·(r_u,i − r̄_u)(r_v,i − r̄_v) / ( sqrt(Σ_{i∈I_uv} w_i·(r_u,i − r̄_u)²) · sqrt(Σ_{i∈I_uv} w_i·(r_v,i − r̄_v)²) ) |  |
| ★ | `offline-online-phases`<br>Offline and online phases of neighbourhood methods | method | 6, 7 | Similarities and neighbour groups are computed ahead of time, then used quickly to make predictions when needed. | Offline phase (training): user-user or item-item similarities and peer groups computed and prestored; Online phase (prediction): similarities and neighbourhoods leveraged to predict |  |
| ◦ | `neighborhood-scalability`<br>Computational cost of neighbourhood methods | concept | 7 | Precomputing similarities between all users takes time and memory that grow with the square of the number of users. | Offline phase of user-based method requires at least O(m²) time and space; m may be tens of millions; online phase is efficient |  |
| ★ | `rrt-user-similarity`<br>R·Rᵀ contains all user similarities | concept | 8, 9 | Multiplying the rating table by its flipped version gives a table of similarity scores for every pair of users. | R contains all similarities: entries of RRᵀ are similarities between users u1 and u2; dummy example R with rows u1 = (1, 4), u2 = (3, 2) over items i1, i2 |  |
| ★ ⚠ | `pca`<br>Principal Component Analysis (PCA) | method | 10 | Finds a few main directions of variation among users so each user's sparse ratings become a short, fully filled vector. | PCA: subtract each item's mean over all users from R, then RRᵀ is the user covariance matrix; approximate it with PCA giving an m × d matrix with d ≪ n |  |
| ★ | `svd`<br>Singular Value Decomposition (SVD) | method | 11 | Splits the rating table exactly into three simpler tables: user patterns, item patterns and the strength of each pattern. | SVD: R = QΣPᵀ; Q (m × m) columns are orthonormal eigenvectors of RRᵀ; P (n × n) columns are orthonormal eigenvectors of RᵀR; Σ (m × n) diagonal with square roots of nonzero eigenvalues of RᵀR, the singular values of R |  |
| ★ | `truncated-svd`<br>Truncated SVD | method | 12 | Keeps only the strongest few patterns of the SVD, giving the best small approximation of the rating table and removing sparsity. | Truncated SVD: R = Q_d Σ_d P_dᵀ with Q_d (m × d), Σ_d (d × d), P_d (n × d) from the d largest eigenvectors/eigenvalues; d ≪ min(m, n); Q_dΣ_d is the reduced m × d representation in the basis P_d; Q_dΣ_dP_dᵀ is optimal among rank-d factorizations |  |

Notes:
- `item-popularity-long-tail`: ws_2026_8.pdf: Chart is an embedded image (extracted and read): (a) item popularity by rank, head covers 83% of all interactions; (b) cumulative share curve, observed Gini 0.79 vs uniform popularity.
- `iuf-weighted-user-similarity`: ws_2026_8.pdf: Square-root signs and Σ are drawn with math-font glyphs not shown in plain-text extraction; confirmed from the PDF content stream. The slide does not call it Pearson correlation.
- `rrt-user-similarity`: ws_2026_8.pdf: Transpose marks are math glyphs not shown in plain-text extraction; confirmed from the PDF content stream.
- `pca`: ws_2026_8.pdf: Single slide; rated core because it is one of the two dense-representation techniques forming the deck's main storyline.
- `svd`: ws_2026_8.pdf: Σ and transpose marks are math glyphs not shown in plain-text extraction; confirmed from the PDF content stream.
- `truncated-svd`: ws_2026_8.pdf: The slide text says the SVD solution is approximated, but the printed formula uses '='. Math glyphs (Σ, ᵀ, ≪) confirmed from the PDF content stream.

## 2. Feature inventory

| Feature | Kind | Status | Route | Path (under `web/`) | Mapped concepts |
|---|---|---|---|---|---|
| `page-home`<br>Home: catalogue overview | page | placeholder | / | `src/app/page.tsx` | 0 |
| `page-recipes`<br>Browse recipes | page | placeholder | /recipes | `src/app/recipes/page.tsx` | 0 |
| `page-recipe-detail`<br>Recipe and More like this | page | placeholder | /recipes/135599 | `src/app/recipes/[id]/page.tsx` | 5 |
| `page-planner`<br>Plan your week | page | placeholder | /planner | `src/app/planner/page.tsx` | 3 |
| `page-pantry`<br>Cook from your fridge | page | placeholder | /pantry | `src/app/pantry/page.tsx` | 3 |
| `page-group`<br>Cook for a group | page | placeholder | /group | `src/app/group/page.tsx` | 0 |
| `page-compare`<br>Compare methods | page | placeholder | /compare | `src/app/compare/page.tsx` | 1 |
| `page-about`<br>How it works | page | done | /about | `src/app/about/page.tsx` | 1 |
| `page-evaluation`<br>How well it works (evaluation) | page | planned | – | – | 1 |
| `component-method-select`<br>Method picker | component | done | – | `src/components/forms/method-select.tsx` | 0 |
| `component-limits`<br>Limits and goals form | component | done | – | `src/features/planning/limits-fields.tsx` | 2 |
| `component-ingredient-picker`<br>Ingredient picker | component | done | – | `src/components/forms/ingredient-picker.tsx` | 0 |
| `component-recommendation-card`<br>Suggestion card with reasons | component | done | – | `src/components/recipes/recommendation-card.tsx` | 7 |
| `component-why-it-matches`<br>Why it matches (score breakdown) | component | done | – | `src/components/recipes/why-it-matches.tsx` | 5 |
| `component-match-score`<br>Match score (High/Medium/Low) | component | done | – | `src/components/recipes/match-score.tsx` | 0 |
| `component-applied-limits`<br>Applied limits chips | component | done | – | `src/components/recipes/applied-limits.tsx` | 2 |
| `component-relaxation-panel`<br>Try this change (relaxations) | component | done | – | `src/components/recipes/relaxation-panel.tsx` | 2 |
| `component-shopping-list`<br>Shopping list | component | done | – | `src/components/recipes/shopping-list.tsx` | 0 |
| `component-member-rows`<br>Group members (exclusions and likes) | component | done | – | `src/features/group/member-rows.tsx` | 0 |
| `component-comparison-grid`<br>Side-by-side comparison with overlap | component | done | – | `src/features/compare/comparison-grid.tsx` | 0 |
| `component-catalog-charts`<br>Catalogue charts | component | placeholder | – | `src/features/overview/catalog-charts.tsx` | 0 |
| `component-algorithm-cards`<br>Method cards | component | done | – | `src/features/about/algorithm-cards.tsx` | 2 |
| `component-glossary`<br>Glossary and ⓘ tips | component | done | – | `src/features/about/glossary-list.tsx` | 1 |
| `component-data-limitations`<br>Data limitations and why no CF | component | done | – | `src/features/about/data-limitations.tsx` | 6 |
| `api-stats`<br>GET /api/stats | api | placeholder | – | `src/app/api/stats/route.ts` | 0 |
| `api-recipes`<br>GET /api/recipes, /api/recipes/{id} | api | placeholder | – | `src/app/api/recipes/route.ts` | 0 |
| `api-similar`<br>GET /api/recipes/{id}/similar | api | placeholder | – | `src/app/api/recipes/[id]/similar/route.ts` | 0 |
| `api-pantry`<br>POST /api/recommendations/pantry | api | placeholder | – | `src/app/api/recommendations/pantry/route.ts` | 0 |
| `api-constraints`<br>POST /api/recommendations/constraints | api | placeholder | – | `src/app/api/recommendations/constraints/route.ts` | 0 |
| `api-weekly`<br>POST /api/plans/weekly | api | placeholder | – | `src/app/api/plans/weekly/route.ts` | 0 |
| `api-group`<br>POST /api/plans/group | api | placeholder | – | `src/app/api/plans/group/route.ts` | 0 |
| `api-evaluation`<br>GET /api/evaluation | api | planned | – | – | 0 |
| `provider-constraints`<br>Constraint filter | provider | placeholder | – | `src/lib/server/preview/constraints.ts` | 1 |
| `provider-relaxation`<br>Relaxation search | provider | placeholder | – | `src/lib/server/preview/relaxation.ts` | 2 |
| `provider-models`<br>Scoring models (KB, CB, hybrid, yardsticks) | provider | placeholder | – | `src/lib/server/preview/models.ts` | 11 |
| `provider-features`<br>TF-IDF and nutrition features | provider | placeholder | – | `src/lib/server/preview/features.ts` | 7 |
| `provider-planners`<br>Weekly and group planners | provider | placeholder | – | `src/lib/server/preview/planners.ts` | 3 |
| `provider-ml-service`<br>Python recommendation service | provider | planned | – | – | 1 |
| `provider-evaluation`<br>Offline evaluation runner | provider | planned | – | – | 15 |
| `provider-sqlite`<br>SQLite recipe store | provider | planned | – | – | 0 |

Status: **done** = finished UI; **placeholder** = works on preview data until Phase 2; **planned** = Phase 2 only.

## 3. Proposed mappings

| | Concept | Relation | Feature | Note |
|---|---|---|---|---|
|  | The recommendation problem | implements | Scoring models (KB, CB, hybrid, yardsticks) | Each method scores every allowed recipe for your request and returns the best ones. |
|  | Creating a top-N list | implements | Scoring models (KB, CB, hybrid, yardsticks) | Every method returns a ranked top-N list (top 10 by default). |
|  | Creating a top-N list | visualises | Cook from your fridge | Cook from your fridge shows the top 10 recipes, best first. |
| ⚠ | Similar users and similar items | implements | Recipe and More like this | More like this finds recipes similar to the one you opened (similar items; there are no users to compare). |
|  | User-item rating matrix | explains | Data limitations and why no CF | Explains that the data has no per-user ratings, so there is no user-item matrix. |
|  | User-based collaborative filtering | explains | Data limitations and why no CF | Why there are no “people like you” suggestions: no users to compare. |
|  | Item-based collaborative filtering | explains | Data limitations and why no CF | Item-to-item neighbours on ratings need per-user ratings, which the data lacks. |
|  | Content-based recommendation | implements | Scoring models (KB, CB, hybrid, yardsticks) | Closest match ranks recipes by their ingredients, description, dish type and nutrition. |
|  | Content-based recommendation | visualises | Cook from your fridge | Cook from your fridge matches your ingredients against each recipe's. |
|  | Content-based recommendation | visualises | Recipe and More like this | More like this ranks recipes by similarity to the opened recipe. |
|  | Content-based recommendation pipeline | implements | TF-IDF and nutrition features | Recipes are turned into feature vectors once; requests are scored against them. |
|  | Item features instead of ratings | implements | TF-IDF and nutrition features | Each recipe is represented by ingredient and description TF-IDF vectors and a nutrition vector. |
|  | Feature engineering by purpose | explains | Data limitations and why no CF | Dish types are derived from recipe names with keyword rules because the source category is constant. |
|  | Nutrition vector | implements | TF-IDF and nutrition features | Kcal, protein, carbs and fat per 100 g form a nutrition vector for similarity. |
|  | Nutrition vector | visualises | Recipe and More like this | The recipe page shows nutrition per 100 g and per portion. |
|  | Nutrition normalisation | implements | TF-IDF and nutrition features | Each nutrient is scaled to [0, 1] before distances are computed. |
|  | Cosine similarity | implements | TF-IDF and nutrition features | Ingredient and description vectors are compared with cosine similarity. |
|  | TF-IDF on ingredient lists | implements | TF-IDF and nutrition features | Ingredients and description words are weighted by TF-IDF, so rare shared ingredients count more. |
|  | TF-IDF on ingredient lists | explains | Method cards | The “Similar ingredient mix” card explains that rare ingredients count more than common ones. |
|  | Dice coefficient | implements | Scoring models (KB, CB, hybrid, yardsticks) | Closest match scores pantry recipes with Dice overlap of the two ingredient sets. |
|  | Dice coefficient | visualises | Why it matches (score breakdown) | Why it matches shows the share of your ingredients used, the share of the recipe you have, and their balance. |
| ⚠ | Cold start | implements | Plan your week | No history is needed: suggestions come from the limits you state, the knowledge-based answer to cold start. |
| ⚠ | Cold start | implements | Cook from your fridge | Works for a first-time visitor: only the ingredients you type are used. |
| ⚠ | Average-profile nearest neighbours | implements | Weekly and group planners | A group member's liked recipe acts as a one-item profile that recipes are compared against. |
|  | Knowledge-based recommendation | implements | Scoring models (KB, CB, hybrid, yardsticks) | Fits your limits filters by your stated needs and ranks by utility. |
|  | Knowledge-based recommendation | visualises | Plan your week | Plan your week is built on the knowledge-based method. |
|  | User needs and domain knowledge | implements | Limits and goals form | You state needs (time, calories, protein, exclusions, dish types); domain rules turn them into filters. |
|  | Constraint-based recommender | implements | Constraint filter | Every limit is a constraint; only recipes meeting all of them are kept. |
|  | Constraint-based recommender | visualises | Applied limits chips | The chips above the results show every constraint in plain words. |
|  | Multi-attribute utility (MAUT) | implements | Scoring models (KB, CB, hybrid, yardsticks) | Recipes are ranked by a weighted sum of utilities: nearer to your nutrient goals and shorter time score higher. |
|  | Multi-attribute utility (MAUT) | visualises | Why it matches (score breakdown) | Why it matches shows each utility part of the score. |
|  | Conflict diagnosis and relaxation | implements | Relaxation search | When too few recipes fit, the smallest sets of limits to loosen are searched and ranked. |
|  | Conflict diagnosis and relaxation | visualises | Try this change (relaxations) | Try this change lists the smallest changes and applies one with a click. |
| ⚠ | QuickXPlain and FastDiag | implements | Relaxation search | Finds minimal sets of conflicting limits, but by exhaustive search over small sets rather than QuickXPlain/FastDiag. |
| ⚠ | Case-based recommender | implements | Recipe and More like this | More like this retrieves the recipes most similar to a given case (the opened recipe). |
|  | Attribute similarity | implements | TF-IDF and nutrition features | Similarity is a weighted sum of per-attribute similarities (ingredients 0.5, description 0.2, dish type 0.1, nutrition 0.2). |
|  | Interaction flow | implements | Plan your week | State your limits → see meals that fit → get relaxation suggestions → apply one. |
|  | Requirement elicitation | implements | Limits and goals form | The limits form and starting points collect the requirements. |
|  | Explanations | implements | Suggestion card with reasons | Every suggestion lists why it was chosen. |
|  | Hybrid recommender | implements | Scoring models (KB, CB, hybrid, yardsticks) | Closest match + ratings blends the content score with the average rating. |
|  | Burke's hybrid taxonomy | explains | Method cards | The hybrid card's technical detail names its design: cascade, then weighted. |
|  | Weighted hybrid | implements | Scoring models (KB, CB, hybrid, yardsticks) | Hybrid score = 0.9 × content score + 0.1 × rating. |
| ⚠ | Parallel ensemble design | implements | Scoring models (KB, CB, hybrid, yardsticks) | The content scorer and the rating signal run side by side and are combined. |
|  | Cascade hybrid | implements | Scoring models (KB, CB, hybrid, yardsticks) | Your limits filter the catalogue first; the content score then ranks what is left. |
|  | Cascade hybrid | implements | Weekly and group planners | The group planner filters by everyone's exclusions, then ranks by members' preferences. |
| ⚠ | Sequential ensemble design | implements | Weekly and group planners | The knowledge-based filter feeds the content-based ranking. |
|  | Four kinds of explanation | implements | Suggestion card with reasons | Reasons are functional for limits and causal for shared ingredients. |
|  | Functional explanation | implements | Suggestion card with reasons | “Meets all 4 of your limits”: explains by the requirement the suggestion fulfils. |
|  | Causal explanation | implements | Suggestion card with reasons | “Uses 3 of your 4 ingredients”: explains by what caused the match. |
|  | Transparency | implements | Why it matches (score breakdown) | Why it matches shows how the score is made up. |
| ⚠ | Effectiveness | implements | Suggestion card with reasons | “You still need …” helps you judge whether the recipe suits you. |
|  | Comprehensibility | implements | Glossary and ⓘ tips | Plain labels with ⓘ tips and a glossary that gives the technical term. |
|  | Education | explains | How it works | How it works explains each method and the data's limits. |
|  | Explanations depend on the algorithm | implements | Suggestion card with reasons | Each method writes its own reasons from the values it used to rank. |
| ⚠ | Explanation interface design | implements | Why it matches (score breakdown) | Short reasons first; details folded into “Why it matches” (progressive disclosure). |
|  | Explanations in constraint-based recommenders | implements | Applied limits chips | The limits in force are always shown in plain words. |
|  | Explanations in constraint-based recommenders | implements | Suggestion card with reasons | Each knowledge-based suggestion states which limits it meets and its goal values. |
| ⚠ | Why and How questions | implements | Why it matches (score breakdown) | “Why it matches” answers why this recipe was suggested. |
|  | Explaining unsatisfiable requests | implements | Try this change (relaxations) | When nothing fits, the app says so and names the smallest changes that would help. |
|  | Explanations in case-based recommenders | implements | Recipe and More like this | More like this explains with what a recipe shares with the opened one (“Shares 8 ingredients with Lasagna”). |
|  | Mean absolute error (MAE) | explains | Data limitations and why no CF | Rating error (MAE) does not apply: there are no per-user ratings to predict. |
|  | Root mean square error (RMSE) | explains | Data limitations and why no CF | Rating error (RMSE) does not apply: there are no per-user ratings to predict. |
|  | Strong, equally tuned baselines | implements | Scoring models (KB, CB, hybrid, yardsticks) | Random pick and Highest rated run as yardsticks for every task. |
|  | Strong, equally tuned baselines | visualises | Compare methods | Compare methods shows any method next to the yardsticks. |
|  | Offline evaluation | implements | Offline evaluation runner | Phase 2: offline tests with hidden answers (pantry masking, same-name recipes). |
|  | Offline evaluation | visualises | How well it works (evaluation) | Phase 2: How well it works reports the offline results. |
|  | Top-K ranking evaluation | evaluates | Offline evaluation runner | Phase 2: metrics at K = 5, 10, 20, matching the top-10 lists in the UI. |
|  | NDCG@K | evaluates | Offline evaluation runner | Phase 2: NDCG@10 is the main measure, fixed in advance. |
|  | Recall@K | evaluates | Offline evaluation runner | Phase 2: Recall@K in the similar-recipes test. |
|  | Hit rate@K | evaluates | Offline evaluation runner | Phase 2: HitRate@K (found in top 10). |
|  | Mean reciprocal rank (MRR) | evaluates | Offline evaluation runner | Phase 2: MRR (how close to first place). |
|  | Beyond-accuracy metrics | evaluates | Offline evaluation runner | Phase 2: coverage, diversity, mean rating and unrated share next to accuracy. |
|  | Catalog coverage | evaluates | Offline evaluation runner | Phase 2: catalogue coverage@10. |
|  | Intra-list diversity | evaluates | Offline evaluation runner | Phase 2: intra-list diversity@10 (1 − ingredient cosine). |
|  | Full-catalog ranking | implements | Offline evaluation runner | Phase 2: every test ranks the whole catalogue, not a sample. |
|  | Statistical rigour | evaluates | Offline evaluation runner | Phase 2: Wilcoxon signed-rank test, hybrid vs content-based. |
| ⚠ | Results by user segment | evaluates | Offline evaluation runner | Phase 2: results by ingredient count and cooking-time segment. |
|  | Reproducibility and simple baselines | implements | Offline evaluation runner | Phase 2: fixed seeds (42, 43, 44) and recorded library versions. |
|  | Use tested metric libraries | implements | Offline evaluation runner | Phase 2: metrics are hand-written, unit-tested and the library versions are recorded. |
|  | Best-practice evaluation checklist | implements | Offline evaluation runner | Phase 2: the protocol follows the checklist (metric fixed in advance, baselines, seeds, significance, segments). |
|  | Offline and online phases of neighbourhood methods | implements | Python recommendation service | Phase 2: features are precomputed offline by `train`; the API scores requests online. |

12 mappings are ⚠ inferred: the link is a reasonable reading of the slides but the lecture does not name the feature's exact behaviour.

## 4. Gaps

### 4a. Core concepts with no feature (64)

| Document | Concept | Type | Pages | Why it has no feature yet |
|---|---|---|---|---|
| ws1 | `mean-centering` Centering ratings around the average | data | 8, 9, 10, 11, 12, 20 | |
| ws1 | `pearson-correlation` Pearson correlation similarity | method | 8, 9, 10, 11, 12, 16, 17, 18, 19 | |
| ws1 | `adjusted-cosine-similarity` Adjusted cosine similarity | method | 12, 21, 22, 23 | |
| ws1 | `recommender-systems-hypothesis` Recommender systems hypothesis | concept | 16, 17, 18, 19 | |
| ws1 | `data-sparsity` Sparsity of interaction data | data | 24, 26, 27, 28 | |
| ws1 | `dimensionality-reduction` Latent factors (dimensionality reduction) | method | 26, 27, 28 | |
| ws2 | `evaluation-paradigms` Evaluation paradigms compared | concept | 5, 6 | |
| ws2 | `evaluation-pipeline` The evaluation pipeline | concept | 7 | |
| ws2 | `data-splitting` Splitting data into training and test sets | data | 20 | |
| ws2 | `temporal-split` Global temporal split | data | 7, 20, 32 | |
| ws2 | `off-policy-evaluation` Off-policy (counterfactual) evaluation | other | 7, 23, 31, 32 | |
| ws2 | `ips` Inverse propensity scoring (IPS) | metric | 7, 23, 31 | |
| ws2 | `online-evaluation` Online evaluation | concept | 5, 6, 25, 26 | |
| ws2 | `ab-test` A/B test | other | 5, 6, 7, 25, 31 | |
| ws2 | `interleaving` Interleaving | other | 5, 6, 7, 25, 31 | |
| ws2 | `online-kpis` Online engagement, business and retention metrics | metric | 7, 26, 31 | |
| ws2 | `guardrail-metrics` Guardrail metrics | metric | 7, 26, 31, 32 | |
| ws2 | `user-studies` User studies and surveys | concept | 5, 6, 7, 28 | |
| ws2 | `metric-cheat-sheet` Metric cheat sheet by goal | other | 31 | |
| ws3 | `probabilistic-content-recommendation` Probabilistic approach | method | 28 | |
| ws3 | `linear-regression-user-profile` Regression user profile | method | 29, 30, 31 | |
| ws4 | `knowledge-based-use-cases` When to use knowledge-based recommenders | concept | 7 | |
| ws4 | `critiquing` Critiquing | concept | 17, 18, 19, 20, 25, 26, 35 | |
| ws4 | `knowledge-based-strengths` Strengths of knowledge-based systems | concept | 28 | |
| ws4 | `knowledge-based-weaknesses` Weaknesses of knowledge-based systems | concept | 29 | |
| ws5 | `top-level-hybrid-designs` Three top-level hybrid designs | concept | 5 | |
| ws5 | `ensemble-hybrid` Ensemble hybrid | method | 5, 8, 14, 18 | |
| ws5 | `monolithic-hybrid` Monolithic hybrid | method | 5, 14, 15, 16, 18 | |
| ws5 | `switching-hybrid` Switching hybrid | method | 6, 10 | |
| ws5 | `boosting-for-cf` Boosting for collaborative filtering | method | 12, 13, 18 | |
| ws5 | `feature-augmentation-hybrid` Feature augmentation hybrid | method | 6, 14 | |
| ws5 | `meta-level-hybrid` Meta-level hybrid | method | 6, 15 | |
| ws5 | `feature-combination-hybrid` Feature combination hybrid | method | 6, 16 | |
| ws5 | `mixed-hybrid` Mixed hybrid | method | 5, 6, 17 | |
| ws5 | `bias-variance-ensembles` Bias-variance view of ensembles ⚠ | concept | 18 | |
| ws6 | `pragmatic-explanation-definition` Pragmatic definition of explanation | concept | 5, 6, 7 | |
| ws6 | `provider-vs-consumer-purpose` Seller vs. buyer purposes | concept | 5, 6, 7, 24 | |
| ws6 | `explanation-goals` Goals of explanations | concept | 8, 9, 10, 11, 12, 13, 14 | |
| ws6 | `trustworthiness` Trustworthiness | concept | 8, 9, 10, 11, 12, 13, 14 | |
| ws6 | `persuasiveness` Persuasiveness | concept | 8, 9, 10, 11, 12, 13, 14, 21, 22, 24 | |
| ws6 | `goal-interactions` Interactions between explanation goals | concept | 9, 10, 11, 24 | |
| ws6 | `cf-explanations` Explanations in collaborative filtering | concept | 12, 13, 14, 21 | |
| ws6 | `herlocker-cf-explanation-study` Herlocker et al. CF explanation study | other | 22 | |
| ws6 | `preferences-shaped-by-explanations` Explanations shape preferences ⚠ | concept | 24 | |
| ws7 | `shilling-attack` Shilling attack | method | 4, 5, 6 | |
| ws7 | `push-attack` Push attack | method | 4, 7, 9, 18 | |
| ws7 | `nuke-attack` Nuke attack | method | 4, 7, 9, 18 | |
| ws7 | `naive-attack` Naive attack | method | 5 | |
| ws7 | `complex-attack` Complex (correlation-copying) attack | method | 6 | |
| ws7 | `algorithm-vulnerability` Vulnerability depends on the base algorithm | concept | 6, 9, 10 | |
| ws7 | `filler-items` Filler items and target item | concept | 7, 9 | |
| ws7 | `prediction-shift` Prediction shift ⚠ | metric | 7 | |
| ws7 | `hit-ratio` Hit-ratio ⚠ | metric | 7 | |
| ws7 | `attack-detection` Attack detection | concept | 12, 13, 14, 18 | |
| ws7 | `online-attack-detection` Online detection at recommendation time | method | 14, 16 | |
| ws7 | `robust-matrix-factorization` Robust matrix factorization | method | 17 | |
| ws7 | `attack-defense-arms-race` Attack and defence arms race | concept | 18 | |
| ws8 | `ir-analogy` Links between recommenders and information retrieval | concept | 4, 5, 7 | |
| ws8 | `inverse-user-frequency` Inverse user frequency | method | 5 | |
| ws8 | `iuf-weighted-user-similarity` User similarity weighted by inverse user frequency | method | 5 | |
| ws8 | `rrt-user-similarity` R·Rᵀ contains all user similarities | concept | 8, 9 | |
| ws8 | `pca` Principal Component Analysis (PCA) ⚠ | method | 10 | |
| ws8 | `svd` Singular Value Decomposition (SVD) | method | 11 | |
| ws8 | `truncated-svd` Truncated SVD | method | 12 | |

The last column is for you or for the alignment audit (next prompt): out of scope, Phase 2, or a feature to add.

### 4b. Features with no concept (19)

| Feature | Kind | Status | Likely reason |
|---|---|---|---|
| `page-home` Home: catalogue overview | page | placeholder | Catalogue overview: data exploration, no lecture concept. |
| `page-recipes` Browse recipes | page | placeholder | Browse/search list: plumbing, no lecture concept. |
| `page-group` Cook for a group | page | placeholder | Group recommendation and least misery are not in the decks. |
| `component-method-select` Method picker | component | done | UI control; could map to strong-baselines or hybrid if you want. |
| `component-ingredient-picker` Ingredient picker | component | done | UI control; could map to requirement-elicitation. |
| `component-match-score` Match score (High/Medium/Low) | component | done | Shows the score band; could map to transparency. |
| `component-shopping-list` Shopping list | component | done | Use-case output from the proposal, not a lecture concept. |
| `component-member-rows` Group members (exclusions and likes) | component | done | Group input; group recommendation is not in the decks. |
| `component-comparison-grid` Side-by-side comparison with overlap | component | done | Shows methods side by side; the page carries strong-baselines. |
| `component-catalog-charts` Catalogue charts | component | placeholder | Descriptive statistics of the data, no lecture concept. |
| `api-stats` GET /api/stats | api | placeholder | Plumbing. |
| `api-recipes` GET /api/recipes, /api/recipes/{id} | api | placeholder | Plumbing. |
| `api-similar` GET /api/recipes/{id}/similar | api | placeholder | API route: the page and provider it serves carry the concepts. |
| `api-pantry` POST /api/recommendations/pantry | api | placeholder | API route: the page and provider it serves carry the concepts. |
| `api-constraints` POST /api/recommendations/constraints | api | placeholder | API route: the page and provider it serves carry the concepts. |
| `api-weekly` POST /api/plans/weekly | api | placeholder | API route: the page and provider it serves carry the concepts. |
| `api-group` POST /api/plans/group | api | placeholder | API route: the page and provider it serves carry the concepts. |
| `api-evaluation` GET /api/evaluation | api | planned | API route: the page and provider it serves carry the concepts. |
| `provider-sqlite` SQLite recipe store | provider | planned | Phase 2 storage, no lecture concept. |

## 5. Inferred concepts (⚠) to confirm

| Concept | Sources | Why inferred |
|---|---|---|
| `filter-bubble` Filter bubble (discussion point) | ws2 p10,11,12 | ws_2026_2.pdf: The slides only name 'Filter Bubble?' as a point to consider; the plain summary's wording is my interpretation, not slide text. |
| `feedback-loops` Feedback loops | ws2 p7,25,29 | ws_2026_2.pdf: The slides mention feedback loops without defining them; the summary's explanation of the loop is my wording. Page 7 shows production logs becoming next round's training data. |
| `preparation-effort-similarity` Similarity by cooking effort | ws3 p16 | ws_2026_3.pdf: Slide does not state which similarity measure is used; importance borderline (one worked table). |
| `bias-variance-ensembles` Bias-variance view of ensembles | ws5 p18 | ws_2026_5.pdf: Appears only on the Key takeaways slide; bagging and randomness injection are not explained elsewhere in this deck. Importance set to core only because of the summary-slide rule. |
| `preferences-shaped-by-explanations` Explanations shape preferences | ws6 p24 | ws_2026_6.pdf: Appears only on the conclusions slide; core assigned because of the summary-slide rule. |
| `prediction-shift` Prediction shift | ws7 p7 | ws_2026_7.pdf: Single slide; rated core because it is one of only two impact measures taught. The Δ symbol is missing from plain-text extraction and was recovered from the PDF content stream (math font glyph code 1). |
| `hit-ratio` Hit-ratio | ws7 p7 | ws_2026_7.pdf: Single slide; rated core because it is one of only two impact measures taught. |
| `pca` Principal Component Analysis (PCA) | ws8 p10 | ws_2026_8.pdf: Single slide; rated core because it is one of the two dense-representation techniques forming the deck's main storyline. |

## What I need from you

1. Wrong or missing concepts, names, pages or types.
2. Mappings to drop, add or change relation; and a yes/no on each ⚠ mapping (or “accept all ⚠”).
3. Whether the unmapped features are fine as they are (plumbing), or should map to something.
4. Library for the Diagram tab: `@xyflow/react` (React Flow), plus `html-to-image` for the PNG export. OK to install both?
