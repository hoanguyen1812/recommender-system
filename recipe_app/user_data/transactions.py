import sqlite3
from collections.abc import Iterator
from contextlib import AbstractContextManager, contextmanager


@contextmanager
def transaction(connection: sqlite3.Connection, begin_statement: str) -> Iterator[sqlite3.Connection]:
    connection.execute(begin_statement)
    try:
        yield connection
    except BaseException:
        connection.execute("ROLLBACK")
        raise
    connection.execute("COMMIT")


def write_transaction(connection: sqlite3.Connection) -> AbstractContextManager[sqlite3.Connection]:
    return transaction(connection, "BEGIN IMMEDIATE")


def read_transaction(connection: sqlite3.Connection) -> AbstractContextManager[sqlite3.Connection]:
    return transaction(connection, "BEGIN DEFERRED")
