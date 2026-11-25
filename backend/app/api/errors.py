"""errors.py — HTTP error mapping (422 validation, 409 missing price)."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.engine.money import EngineValidationError
from app.engine.prices import MissingPriceError


class MissingPrices(Exception):
    """One or more commodities have no resolvable price.

    Attributes:
        commodity_ids: Sorted ids the user must price.
    """

    def __init__(self, commodity_ids: list[str]) -> None:
        self.commodity_ids = sorted(set(commodity_ids))
        super().__init__(f"missing prices: {', '.join(self.commodity_ids)}")


def _missing(commodity_ids: list[str]) -> JSONResponse:
    return JSONResponse(
        status_code=409,
        content={
            "detail": {
                "code": "missing_price",
                "commodity_ids": commodity_ids,
                "message": "No price for these ingredients. Enter your market price.",
            }
        },
    )


def install_error_handlers(app: FastAPI) -> None:
    """Register engine-error handlers on the app."""

    @app.exception_handler(EngineValidationError)
    async def _validation(_: Request, exc: EngineValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={"detail": [{"loc": ["body"], "msg": str(exc), "type": "engine_validation"}]},
        )

    @app.exception_handler(MissingPrices)
    async def _missing_many(_: Request, exc: MissingPrices) -> JSONResponse:
        return _missing(exc.commodity_ids)

    @app.exception_handler(MissingPriceError)
    async def _missing_one(_: Request, exc: MissingPriceError) -> JSONResponse:
        return _missing([exc.commodity_id])
