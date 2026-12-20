import time


def main() -> None:
    print("Demo script started", flush=True)
    for step in range(1, 11):
        print(f"Step {step}/10: working...", flush=True)
        time.sleep(1)
    print("Demo script finished", flush=True)


if __name__ == "__main__":
    main()
