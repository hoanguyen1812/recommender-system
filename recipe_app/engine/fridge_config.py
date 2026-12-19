FRIDGE_WEIGHTS: dict[str, float] = {
    "coverage": 0.6,
    "fridgeShare": 0.2,
    "fewMissing": 0.15,
    "quality": 0.05,
}

MISSING_CAP = 5
ALMOST_THERE_MAX_MISSING = 2
MAX_REASONS = 3
MAX_SUGGESTIONS = 4
QUICK_RECIPE_MINUTES = 30

NOT_VEGETARIAN_WORDS: tuple[str, ...] = (
    "chicken",
    "beef",
    "pork",
    "bacon",
    "ham",
    "sausage",
    "turkey",
    "lamb",
    "veal",
    "duck",
    "venison",
    "meat",
    "steak",
    "pepperoni",
    "salami",
    "prosciutto",
    "chorizo",
    "hot dog",
    "lard",
    "gelatin",
    "fish",
    "salmon",
    "tuna",
    "cod",
    "tilapia",
    "halibut",
    "sardine",
    "anchovy",
    "shrimp",
    "prawn",
    "crab",
    "lobster",
    "clam",
    "mussel",
    "oyster",
    "scallop",
    "seafood",
    "worcestershire sauce",
)

NOT_VEGAN_WORDS: tuple[str, ...] = (
    *NOT_VEGETARIAN_WORDS,
    "milk",
    "butter",
    "buttermilk",
    "cheese",
    "cream",
    "yogurt",
    "egg",
    "honey",
    "mayonnaise",
    "ghee",
    "whey",
    "custard",
)

PLANT_BASED_EXCEPTIONS: tuple[str, ...] = (
    "peanut butter",
    "almond butter",
    "apple butter",
    "cocoa butter",
    "coconut milk",
    "coconut cream",
    "almond milk",
    "soy milk",
    "rice milk",
    "oat milk",
    "cream of tartar",
    "vegan",
    "dairy-free",
    "egg-free",
)
