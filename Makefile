PYTHON ?= python3
NODE ?= node
ANDROID_SDK = $(or $(ANDROID_HOME),$(HOME)/Android/Sdk)

.PHONY: check lint test-java compile-android test-launcher test-py test-sh test-js test-e2e validate voice-build voice-verify build install sync status anomalies coach insights web-build web-build-standalone web-build-lite web-serve web-deploy

lint:
	bash -n kids/build.sh
	bash -n kids/kidsctl.sh
	bash -n tests/test_kidsctl.sh
	bash -n scripts/deploy_web.sh
	$(PYTHON) -c 'import sys; from pathlib import Path; [compile(Path(p).read_bytes(), p, "exec") for p in sys.argv[1:]]' $(wildcard kids/*.py) scripts/build_web.py
	$(PYTHON) kids/voice_pack.py lint

test-java:
	@mkdir -p kids/build/test-classes
	javac --release 17 -d kids/build/test-classes \
		kids/src/pl/devices/kids/SessionMeter.java \
		kids/src/pl/devices/kids/UnlockRules.java \
		kids/src/pl/devices/kids/MasteryRules.java \
		kids/src/pl/devices/kids/RotationRules.java \
		kids/src/pl/devices/kids/SpeechText.java \
		kids/src/pl/devices/kids/ProfileRules.java \
		kids/src/pl/devices/kids/PolicyRules.java \
		kids/src/pl/devices/kids/ScreenBlocks.java \
		kids/src/pl/devices/kids/DayCard.java \
		tests/KidsLogicTest.java
	java -cp kids/build/test-classes pl.devices.kids.KidsLogicTest

# Kompiluje cały launcher przeciwko android.jar, bez podpisu i bez ruszania kids/build/kids.apk.
# Brak SDK pomija krok, chyba że REQUIRE_ANDROID_SDK=1.
compile-android:
	@set -e; \
	aapt2=$$(ls -d "$(ANDROID_SDK)"/build-tools/*/aapt2 2>/dev/null | sort -V | tail -1); \
	jar=$$(ls -d "$(ANDROID_SDK)"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1); \
	if [ -z "$$aapt2" ] || [ -z "$$jar" ]; then \
		if [ "$(REQUIRE_ANDROID_SDK)" = 1 ]; then \
			echo "BŁĄD: compile-android (brak Android SDK w $(ANDROID_SDK))" >&2; exit 1; \
		fi; \
		echo "SKIP: compile-android (brak Android SDK)"; exit 0; \
	fi; \
	gen=kids/build/check-gen; classes=kids/build/check-classes; \
	rm -rf "$$gen" "$$classes"; \
	mkdir -p "$$gen" "$$classes"; \
	"$$aapt2" compile --dir kids/res -o "$$gen/res.zip"; \
	"$$aapt2" link -I "$$jar" --manifest kids/AndroidManifest.xml --java "$$gen" -o "$$gen/res.apk" "$$gen/res.zip"; \
	find kids/src "$$gen" -name '*.java' > "$$gen/sources.txt"; \
	javac -Xlint:-options --release 17 -cp "$$jar" -d "$$classes" "@$$gen/sources.txt"; \
	echo "PASS: compile-android ($$(find kids/src -name '*.java' | wc -l) klas + R.java)"

# Pierwszy start launchera na zapisie z poprzedniej wersji, bez telefonu i emulatora. Bez SDK pominięty jak compile-android.
test-launcher: compile-android
	@set -e; \
	jar=$$(ls -d "$(ANDROID_SDK)"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1); \
	classes=kids/build/check-classes; out=kids/build/test-launcher; \
	if [ -z "$$jar" ] || [ ! -d "$$classes" ]; then echo "SKIP: test-launcher (brak Android SDK)"; exit 0; fi; \
	mkdir -p "$$out"; \
	javac -Xlint:-options -nowarn --release 17 -cp "$$jar" -d "$$out" $$(find tests/launcher -name '*.java'); \
	javac -Xlint:-options -nowarn --release 17 -cp "$$out:$$classes:$$jar" -d "$$out" tests/LauncherFlow.java; \
	java -cp "$$out:$$classes:$$jar" pl.devices.kids.LauncherFlow kids-library/library.json

test-py:
	PYTHONDONTWRITEBYTECODE=1 $(PYTHON) -m unittest discover -s tests -p 'test_*.py' -v

test-sh:
	bash tests/test_kidsctl.sh

test-js:
	$(NODE) tests/test_kids_games_soak.mjs

test-e2e:
	$(NODE) tests/e2e_parallel.mjs

validate:
	@if [ -d kids-library/videos ]; then \
		./kids/kidsctl.sh validate; \
	else \
		./kids/kidsctl.sh validate --allow-missing-media; \
	fi

check: lint test-java compile-android test-launcher test-py test-sh test-js test-e2e validate

voice-build:
	./kids/kidsctl.sh voice-build

voice-verify:
	./kids/kidsctl.sh voice-verify

build:
	./kids/build.sh

install:
	./kids/kidsctl.sh install

sync:
	./kids/kidsctl.sh sync

status:
	./kids/kidsctl.sh status

anomalies:
	./kids/kidsctl.sh anomalies

coach:
	./kids/kidsctl.sh coach

insights:
	./kids/kidsctl.sh insights

web-build:
	$(PYTHON) scripts/build_web.py

web-build-standalone:
	$(PYTHON) scripts/build_web.py --standalone

web-build-lite:
	$(PYTHON) scripts/build_web.py --standalone --lite

web-serve: web-build
	@echo "Otwórz w przeglądarce: http://127.0.0.1:8765/"
	$(PYTHON) -m http.server 8765 --bind 127.0.0.1 --directory dist/web

web-deploy: web-build-standalone
	./scripts/deploy_web.sh
