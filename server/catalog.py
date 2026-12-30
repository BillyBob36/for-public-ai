"""The four models on the page, and who runs each provider address."""

from dataclasses import dataclass, field
from urllib.parse import urlsplit


@dataclass(frozen=True)
class Model:
    id: str
    name: str
    maker: str
    country: str
    country_name: str
    # True when every provider configured for this model is Swiss.
    swiss: bool = False
    extra: dict = field(default_factory=dict)

    @property
    def refusal(self) -> str:
        return f"No Swiss provider runs {self.name}. Your question was not sent. Apertus is the Swiss option."

    def public(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "maker": self.maker,
            "country": self.country,
            "countryName": self.country_name,
            "swiss": self.swiss,
        }


@dataclass(frozen=True)
class Provider:
    name: str
    country: str
    country_name: str


UNKNOWN = "location unknown"

MODELS = (
    Model("swiss-ai/apertus-v1.5-70b", "Apertus 1.5 70B", "Swiss AI Initiative", "CH", "Switzerland", swiss=True),
    Model("aisingapore/Qwen-SEA-LION-v5-27B", "SEA-LION v5 27B", "AI Singapore", "SG", "Singapore"),
    Model(
        "BSC-LT/ALIA-40b-instruct",
        "ALIA 40B",
        "Barcelona Supercomputing Center",
        "ES",
        "Spain",
        # Same setting as the fix listed on the page: without it the model answers with its draft reasoning.
        extra={"chat_template_kwargs": {"enable_thinking": False}},
    ),
    Model("speakleash/Bielik-11B-v3.2-Instruct", "Bielik 11B", "SpeakLeash", "PL", "Poland"),
)

# Where the model runs, only when a public page of the provider says so. Same rule as the patch.
PROVIDERS = {
    "maas.phoeniqs.com": Provider("Phoeniqs", "CH", "Switzerland"),
    "api.infomaniak.com": Provider("Infomaniak", "CH", "Switzerland"),
    "api.swisscom.com": Provider("Swisscom", "CH", "Switzerland"),
    "llmlab.plgrid.pl": Provider("PLGrid", "PL", "Poland"),
    "api.sea-lion.ai": Provider("AI Singapore", "", UNKNOWN),
    "api.nextbit256.com": Provider("Nextbit 256", "", UNKNOWN),
}


def model_by_id(model_id: object) -> Model | None:
    return next((model for model in MODELS if model.id == model_id), None)


def provider_for(api_base: str | None) -> Provider:
    host = urlsplit(api_base or "").hostname or ""
    return PROVIDERS.get(host) or Provider(host or "Unknown provider", "", UNKNOWN)
