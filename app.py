import os

from recipe_app import create_app

app = create_app()


def run_local_server() -> None:
    url_prefix = os.environ.get("RECSYS_URL_PREFIX", "").rstrip("/")
    if not url_prefix:
        app.run(host="127.0.0.1", port=5000)
        return
    from werkzeug.middleware.dispatcher import DispatcherMiddleware
    from werkzeug.serving import run_simple

    from flask import Flask

    mounted = DispatcherMiddleware(Flask("unmounted"), {url_prefix: app.wsgi_app})
    print(f"Serving on http://127.0.0.1:5000{url_prefix}/")
    run_simple("127.0.0.1", 5000, mounted, threaded=True)


if __name__ == "__main__":
    run_local_server()
