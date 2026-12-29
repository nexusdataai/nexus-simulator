"""S3 client factory respects MinIO vs LocalStack endpoint env vars."""

import os

import pytest

from nexus_simulator.adapters.s3 import create_s3_client


@pytest.mark.parametrize(
    "env,expected",
    [
        ({"AWS_ENDPOINT_URL_S3": "http://minio:9000", "AWS_ACCESS_KEY_ID": "a", "AWS_SECRET_ACCESS_KEY": "b"}, "http://minio:9000"),
        ({"USE_LOCALSTACK": "true", "AWS_ACCESS_KEY_ID": "a", "AWS_SECRET_ACCESS_KEY": "b"}, "http://localhost:4566"),
        (
            {
                "USE_LOCALSTACK": "true",
                "AWS_ENDPOINT_URL_S3": "http://minio:9000",
                "AWS_ACCESS_KEY_ID": "a",
                "AWS_SECRET_ACCESS_KEY": "b",
            },
            "http://minio:9000",
        ),
    ],
)
def test_create_s3_client_endpoint(monkeypatch, env, expected):
    for key in (
        "AWS_ENDPOINT_URL_S3",
        "AWS_ENDPOINT_URL",
        "USE_LOCALSTACK",
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
    ):
        monkeypatch.delenv(key, raising=False)
    for key, val in env.items():
        monkeypatch.setenv(key, val)

    calls: list[dict] = []

    class FakeBoto3:
        @staticmethod
        def client(service, **kwargs):
            calls.append(kwargs)
            return object()

    monkeypatch.setattr("nexus_simulator.adapters.s3.boto3", FakeBoto3)
    create_s3_client("us-west-2")
    assert calls[-1]["endpoint_url"] == expected