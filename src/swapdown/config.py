"""Load settings from swapdown.toml and secrets from .env."""

import os
import sys
import tomllib
from decimal import Decimal
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv
from pydantic import BaseModel, ConfigDict, Field, ValidationError

# A server can point at another settings file, e.g. one where Ollama runs in a separate container.
DEFAULT_CONFIG_PATH = Path(os.environ.get("SWAPDOWN_CONFIG", "swapdown.toml"))
DEFAULT_ENV_PATH = Path(".env")


class ConfigError(Exception):
    """Raised when settings or secrets are missing or invalid."""


class ModelSettings(BaseModel):
    """One model the kit can call, as described in swapdown.toml."""

    # Reject unknown keys, so a typo like "modle_id" fails loudly.
    model_config = ConfigDict(extra="forbid")

    provider: Literal["openai_compat", "gemini", "regex"]
    label: str = ""
    model_id: str
    base_url: str | None = None
    # The .env variable that holds this model's API key. Empty for a local model.
    api_key_env: str = ""
    # Extra request fields only this server understands, such as OpenRouter's provider rules.
    extra_body: dict[str, Any] = Field(default_factory=dict)
    # How long to wait for one answer. A small server with no GPU needs minutes, not seconds.
    timeout_seconds: float = Field(default=120.0, gt=0)
    input_usd_per_million: float = 0.0
    output_usd_per_million: float = 0.0


class PipelineSettings(BaseModel):
    """Paths, the teacher, the held-out layouts and how many calls run at once."""

    model_config = ConfigDict(extra="forbid")

    data_dir: Path = Path("data")
    runs_dir: Path = Path("runs")
    teacher: str = "qwen-9b"
    # A second model that labels the same inputs. Only answers both agree on are trained on.
    second_teacher: str = ""
    heldout_layouts: list[str] = Field(default_factory=list)
    workers: int = Field(default=1, ge=1)
    eval_count: int = Field(default=150, ge=1)
    validation_share: float = Field(default=0.1, ge=0, lt=1)
    # An eval set that is the exam instead of the held-out layouts. For jobs with no generator.
    exam_set: str = ""


class TrainingSettings(BaseModel):
    """LoRA training settings for the GPU pod."""

    model_config = ConfigDict(extra="forbid")

    base_model: str = "unsloth/Qwen3.5-2B"
    max_seq_length: int = 4096
    epochs: int = 2
    learning_rate: float = 2e-4
    lora_rank: int = 16
    batch_size: int = 4
    gradient_accumulation: int = 2
    output_dir: Path = Path("runs/student")
    gguf_quantization: str = "q8_0"
    gpu_usd_per_hour: float = 1.99


class GoLiveSettings(BaseModel):
    """The bar the student must clear before the router may give it all traffic."""

    model_config = ConfigDict(extra="forbid")

    min_checker_pass_rate: float = Field(default=0.75, ge=0, le=1)
    min_checker_precision: float = Field(default=0.95, ge=0, le=1)
    # A perfect score on a handful of examples proves nothing.
    min_exam_size: int = Field(default=100, ge=1)


class RouterSettings(BaseModel):
    """Which model the router tries first, which one it falls back to, and the canary share."""

    model_config = ConfigDict(extra="forbid")

    student: str = "student"
    big_model: str = "gemini"
    canary_share: float = Field(default=0.1, ge=0, le=1)
    # The safety switch looks at this many of the student's latest answers.
    safety_window: int = Field(default=20, ge=1)
    # Keep the question and answer of every live call in data/calls.jsonl.
    save_calls: bool = True


class DemoSettings(BaseModel):
    """The public demo API: who may call it, how often, and how many sample invoices it shows."""

    model_config = ConfigDict(extra="forbid")

    # Pydantic copies list defaults per instance, so this is safe to share.
    allowed_origins: list[str] = ["http://localhost:3000"]
    tries_per_minute: int = Field(default=10, ge=1)
    sample_count: int = Field(default=8, ge=1)
    # Models whose saved held-out answers are shown beside the student's live one.
    compare_models: list[str] = ["qwen-2b", "gemini"]
    # Shown on the console when the safety switch has turned the student off.
    alert_note: str = ""


class AgentSettings(BaseModel):
    """The example accounts-payable agent: the model it calls, and when a person must approve."""

    model_config = ConfigDict(extra="forbid")

    # A model name from [models]; "router" sends the agent's calls through swapdown serve.
    model: str = "router"
    # Invoices with a grand total above this many rupees always go to a person.
    approval_limit: Decimal = Field(default=Decimal("500000"), gt=0)


class MiningSettings(BaseModel):
    """Failure mining: the embedding model, the model that names clusters, and the cluster cap."""

    model_config = ConfigDict(extra="forbid")

    embedding_model: str = "qwen3-embedding:0.6b"
    embedding_url: str = "http://localhost:11434/v1"
    # A model name from [models]. Empty means the teacher.
    namer: str = ""
    max_clusters: int = Field(default=8, ge=2)


class HostedSettings(BaseModel):
    """The hosted app: how long a login lasts, and when a cheaper model is close enough."""

    model_config = ConfigDict(extra="forbid")

    # Where customers send copies of their calls, as the Connect page shows it.
    receive_url: str = "http://localhost:8100/v1/calls"
    session_days: int = Field(default=14, ge=1)
    # Tries allowed each minute: for one email, and from one visitor.
    logins_per_minute: int = Field(default=5, ge=1)
    logins_per_visitor: int = Field(default=10, ge=1)
    # New accounts allowed each day, from everyone together.
    sign_ups_per_day: int = Field(default=20, ge=0)
    # What one key may send. A request is a call, so max_call_kb is the largest call.
    max_call_kb: int = Field(default=100, ge=1)
    calls_per_minute: int = Field(default=60, ge=1)
    calls_per_day: int = Field(default=5000, ge=1)
    megabytes_per_day: int = Field(default=20, ge=1)
    # Received calls are deleted after this many days.
    keep_days: int = Field(default=30, ge=1)
    # The free model that finds people's names, and how sure it must be.
    name_model: str = "urchade/gliner_small-v2.1"
    name_model_revision: str = "main"
    name_threshold: float = Field(default=0.8, ge=0, le=1)
    # The most a cheaper model's score may trail today's model, even at the bad end of its range.
    max_score_drop: float = Field(default=0.05, ge=0, le=1)
    # A model name from [models] that says which jobs are worth testing, and its limits.
    label_model: str = "job-reader"
    label_samples: int = Field(default=10, ge=1)
    label_min_calls: int = Field(default=10, ge=1)
    labels_per_day: int = Field(default=20, ge=1)
    label_pass_mark: float = Field(default=0.8, ge=0, le=1)
    # Model names from [models]: the cheaper ones a comparison asks, and the one that marks them.
    compare_models: list[str] = []
    grade_model: str = "job-reader"
    compare_samples: int = Field(default=120, ge=1)
    compare_min_calls: int = Field(default=20, ge=1)
    compare_max_usd: float = Field(default=3.0, gt=0)
    compares_per_day: int = Field(default=5, ge=1)
    compare_workers: int = Field(default=6, ge=1)
    # The one free comparison of an account nobody invited: fewer models, and what asking them may
    # cost us. The marking is not counted in it.
    free_compare_models: list[str] = []
    free_compare_max_usd: float = Field(default=0.10, gt=0)
    # From everyone together. 0 closes the free ones.
    free_compares_per_day: int = Field(default=5, ge=0)
    grade_pass_mark: float = Field(default=0.9, ge=0, le=1)
    # What a rented GPU that is always on costs, for a team that runs its own trained model.
    gpu_usd_per_month: float = Field(default=365.0, gt=0)


class Config(BaseModel):
    """Everything in swapdown.toml."""

    model_config = ConfigDict(extra="forbid")

    # The package that holds the job: its answer shape, prompt, rules and examples.
    job: str = "swapdown.jobs.gst_invoice"
    # The folder that holds a private job's package, so company code never enters this repo.
    job_dir: Path | None = None
    models: dict[str, ModelSettings]
    pipeline: PipelineSettings = Field(default_factory=PipelineSettings)
    training: TrainingSettings = Field(default_factory=TrainingSettings)
    go_live: GoLiveSettings = Field(default_factory=GoLiveSettings)
    router: RouterSettings = Field(default_factory=RouterSettings)
    demo: DemoSettings = Field(default_factory=DemoSettings)
    agent: AgentSettings = Field(default_factory=AgentSettings)
    mining: MiningSettings = Field(default_factory=MiningSettings)
    hosted: HostedSettings = Field(default_factory=HostedSettings)

    def get_model(self, name: str) -> ModelSettings:
        """Return the model with this short name, or raise a clear error."""
        if name not in self.models:
            known_names = ", ".join(sorted(self.models))
            raise ConfigError(f"Unknown model '{name}'. Known models: {known_names}")
        return self.models[name]


def load_config(path: Path = DEFAULT_CONFIG_PATH) -> Config:
    """Read swapdown.toml and check it against the Config shape."""
    if not path.exists():
        raise ConfigError(f"Config file not found: {path}")
    with path.open("rb") as config_file:
        raw_config = tomllib.load(config_file)
    try:
        config = Config.model_validate(raw_config)
    except ValidationError as error:
        raise ConfigError(f"{path} is invalid:\n{error}") from error
    if config.job_dir:
        add_to_import_path(config.job_dir)
    return config


def add_to_import_path(folder: Path) -> None:
    """Let Python import a job from a folder outside this package."""
    location = str(folder.resolve())
    if location not in sys.path:
        sys.path.append(location)


def get_secret(name: str, env_path: Path = DEFAULT_ENV_PATH) -> str:
    """Return a secret from the environment or the .env file."""
    # Real environment variables win over .env, so CI and servers can set their own.
    load_dotenv(env_path, override=False)
    value = os.environ.get(name)
    if not value:
        raise ConfigError(f"{name} is not set. Add it to .env; docs/guide.md lists every key.")
    return value
