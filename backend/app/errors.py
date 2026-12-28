"""Business errors shared by services; the API layer maps them to JSON responses."""


class AppError(Exception):
    def __init__(self, code: str, http_status: int, detail: str) -> None:
        super().__init__(detail)
        self.code = code
        self.http_status = http_status
        self.detail = detail
