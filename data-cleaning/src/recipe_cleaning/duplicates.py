from collections import defaultdict
from dataclasses import dataclass, field

from recipe_cleaning.models import QualityFlag


@dataclass(frozen=True)
class RecipeShape:
    id: int
    name: str
    ingredients: frozenset[str]
    directions: tuple[str, ...]


@dataclass
class DuplicateMarks:
    group_of: dict[int, int] = field(default_factory=dict)
    duplicate_of: dict[int, int] = field(default_factory=dict)
    flags: dict[int, list[QualityFlag]] = field(default_factory=lambda: defaultdict(list))
    exact_groups: int = 0
    renamed_groups: int = 0
    near_groups: int = 0

    @property
    def recipes_in_groups(self) -> int:
        return len(self.group_of)


def groups_by(shapes: list[RecipeShape], key) -> list[list[RecipeShape]]:
    grouped: dict[object, list[RecipeShape]] = defaultdict(list)
    for shape in shapes:
        grouped[key(shape)].append(shape)
    return [
        sorted(members, key=lambda shape: shape.id)
        for members in grouped.values()
        if len(members) > 1
    ]


def mark_copies(shapes: list[RecipeShape], marks: DuplicateMarks) -> None:
    for members in groups_by(shapes, lambda shape: (shape.ingredients, shape.directions)):
        original = members[0]
        names = {shape.name.lower() for shape in members}
        if len(names) == 1:
            marks.exact_groups += 1
        else:
            marks.renamed_groups += 1
        for shape in members:
            marks.group_of[shape.id] = original.id
            if shape.id == original.id:
                continue
            marks.duplicate_of[shape.id] = original.id
            same_name = shape.name.lower() == original.name.lower()
            flag = "duplicate_exact" if same_name else "duplicate_renamed"
            rule = "D1" if same_name else "D2"
            detail = f"{rule}: same ingredients and directions as recipe {original.id}"
            marks.flags[shape.id].append(QualityFlag(flag=flag, field="recipe", detail=detail))


def mark_near_copies(shapes: list[RecipeShape], marks: DuplicateMarks) -> None:
    for members in groups_by(shapes, lambda shape: (shape.name.lower(), shape.ingredients)):
        directions = {shape.directions for shape in members}
        if len(directions) == 1:
            continue
        marks.near_groups += 1
        ids = [shape.id for shape in members]
        for shape in members:
            others = ", ".join(str(other) for other in ids if other != shape.id)
            detail = f"D3: same name and ingredients, other directions, as recipe {others}"
            marks.flags[shape.id].append(
                QualityFlag(flag="near_duplicate", field="recipe", detail=detail)
            )


def find_duplicates(shapes: list[RecipeShape]) -> DuplicateMarks:
    marks = DuplicateMarks()
    mark_copies(shapes, marks)
    mark_near_copies(shapes, marks)
    return marks
