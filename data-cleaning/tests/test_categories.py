import pytest

from recipe_cleaning.categories import derive_category


@pytest.mark.parametrize(
    ("name", "category"),
    [
        ("1-2-3 Cheddar Broccoli Casserole", "Main"),
        ("Pumpkin Bread Pudding", "Dessert"),
        ("Chicken Soup with Rice", "Soup & Stew"),
        ("Garlic Mashed Potatoes", "Side"),
        ("Chicken and Potatoes", "Main"),
        ("Strawberry Smoothie", "Drink"),
        ("Frosted Strawberries", "Other"),
    ],
)
def test_derives_the_dish_type_from_the_name(name: str, category: str) -> None:
    assert derive_category(name) == category
