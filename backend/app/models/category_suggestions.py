from pydantic import BaseModel, ConfigDict, Field, field_validator


class CategorySuggestionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    suggested_name: str = Field(
        min_length=3,
        max_length=120,
    )

    suggested_description: str | None = Field(
        default=None,
        max_length=1000,
    )

    suggested_parent_category_id: int | None = Field(
        default=None,
        gt=0,
    )

    @field_validator("suggested_name")
    @classmethod
    def clean_category_name(cls, value: str) -> str:
        value = " ".join(value.split())

        if len(value) < 3:
            raise ValueError(
                "Category name must contain at least 3 characters."
            )

        return value

    @field_validator("suggested_description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip()

        return value or None
