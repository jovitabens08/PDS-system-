from pymongo import MongoClient
from django.conf import settings

_client = None

def get_client():
    global _client
    if _client is None:
        _client = MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=5000)
    return _client

def get_db():
    return get_client()[settings.MONGODB_NAME]

def get_collection(name):
    return get_db()[name]