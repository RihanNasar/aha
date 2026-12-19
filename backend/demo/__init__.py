"""Demo classes. `chapter` ones are taught from the sample chapter and are graded against it."""

MATTER = "Science, class 8"


def _matter(file: str, tutor: str, student: str, days_ago: int) -> dict:
    return {"file": f"matter-{file}.txt", "tutor": tutor, "student": student, "subject": MATTER, "days_ago": days_ago, "chapter": True}


SESSIONS = [
    _matter("rahul-1", "Suresh", "Rahul", 24),
    _matter("meera-1", "Divya", "Meera", 21),
    _matter("arjun-1", "Divya", "Arjun", 17),
    _matter("rahul-2", "Suresh", "Rahul", 12),
    _matter("meera-2", "Divya", "Meera", 9),
    _matter("arjun-2", "Anita", "Arjun", 5),
    _matter("rahul-3", "Suresh", "Rahul", 2),
]
