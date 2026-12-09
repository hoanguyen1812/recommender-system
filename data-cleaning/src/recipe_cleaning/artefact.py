import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from pydantic import BaseModel

from recipe_cleaning.dictionary import Resolution
from recipe_cleaning.models import (
    CleanManifest,
    CleanRecipe,
    IngredientAlias,
    IngredientsFile,
    SourceFile,
)

CLEANING_VERSION = "1.0.0"


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def rules_sha256(rules_folder: Path) -> str:
    lines = []
    for path in sorted(rules_folder.iterdir(), key=lambda path: path.name):
        if path.is_file():
            lines.append(f"{path.name}\n{file_sha256(path)}\n")
    return hashlib.sha256("".join(lines).encode("utf-8")).hexdigest()


def to_json_line(model: BaseModel) -> str:
    data = model.model_dump(mode="json", by_alias=True)
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as file:
        file.write(text)


def write_json(path: Path, data: object) -> None:
    write_text(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def write_recipes(path: Path, recipes: list[CleanRecipe]) -> None:
    write_text(path, "".join(to_json_line(recipe) + "\n" for recipe in recipes))


def build_ingredients_file(resolution: Resolution, alias_uses: dict[str, int]) -> IngredientsFile:
    aliases = [
        IngredientAlias(
            alias_name=alias.alias_name,
            canonical_name=alias.canonical_name,
            match_type=alias.match_type,
            confidence=alias.confidence,
            rule=alias.rule,
            source=alias.source,
            recipe_uses=alias_uses[alias.alias_name],
        )
        for alias in resolution.aliases.values()
        if alias.alias_name in alias_uses
    ]
    return IngredientsFile(aliases=sorted(aliases, key=lambda alias: alias.alias_name))


def write_ingredients(path: Path, ingredients: IngredientsFile) -> None:
    data = ingredients.model_dump(mode="json", by_alias=True)
    write_json(path, data)


@dataclass(frozen=True)
class ManifestInput:
    source_file: Path
    source_sha256: str
    rules_sha256: str
    recipes_file: Path
    ingredients_file: Path
    recipes: int
    rows_read: int
    rows_rejected: int
    review_pending: int


def manifest(facts: ManifestInput) -> CleanManifest:
    return CleanManifest(
        cleaning_version=CLEANING_VERSION,
        source=SourceFile(file=facts.source_file.name, sha256=facts.source_sha256),
        rules_sha256=facts.rules_sha256,
        recipes_file=facts.recipes_file.name,
        recipes_sha256=file_sha256(facts.recipes_file),
        ingredients_file=facts.ingredients_file.name,
        ingredients_sha256=file_sha256(facts.ingredients_file),
        recipes=facts.recipes,
        rows_read=facts.rows_read,
        rows_rejected=facts.rows_rejected,
        review_pending=facts.review_pending,
    )


def write_manifest(path: Path, written: CleanManifest) -> None:
    write_json(path, written.model_dump(mode="json", by_alias=True))
