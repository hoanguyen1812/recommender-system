import logging

from flask import Flask

from recipe_app import site
from recipe_app.api import admin_routes, preview_routes, user_data_routes
from recipe_app.database import register_database
from recipe_app.dataset_file import ensure_dataset_database
from recipe_app.engine.startup import load_engine
from recipe_app.errors import register_error_handlers
from recipe_app.settings import Settings, settings_from_environment
from recipe_app.user_data.startup import initialise_user_data

MAX_REQUEST_BYTES = 1024 * 1024


def configure_logging() -> None:
    if not logging.getLogger().handlers:
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


def create_app(settings: Settings | None = None) -> Flask:
    configure_logging()
    settings = settings or settings_from_environment()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    app = Flask(__name__, static_folder=None)
    app.json.sort_keys = False
    app.json.ensure_ascii = False
    app.config["MAX_CONTENT_LENGTH"] = MAX_REQUEST_BYTES
    app.config["RECIPE_SETTINGS"] = settings
    app.config["DATASET_DATABASE_PATH"] = ensure_dataset_database(settings)
    app.config["APP_DATABASE_PATH"] = settings.app_database_path
    app.extensions["site_files"] = site.SiteFiles(settings.frontend_dir)
    register_database(app)
    register_error_handlers(app)
    app.register_blueprint(preview_routes.blueprint)
    app.register_blueprint(user_data_routes.blueprint)
    app.register_blueprint(admin_routes.blueprint)
    app.register_blueprint(site.blueprint)
    with app.app_context():
        initialise_user_data(app)
        load_engine(app)
    return app
