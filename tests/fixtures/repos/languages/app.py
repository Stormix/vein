import os.path
from .models import User, Group

LIMIT = 3


class Cart:
    def add(self, item):
        self.items.append(item)


def _private():
    return User()
