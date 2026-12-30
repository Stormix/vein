/* The service must never show a window, however it is started. */
#include <windows.h>

/* A windowless program, so Windows opens no console for it. Blood does not take linker flags; lld
 * reads this directive from the object file. */
#pragma comment(linker, "/SUBSYSTEM:WINDOWS /ENTRY:mainCRTStartup")

/* `ALLOC_CONSOLE_OPTIONS` of Windows 11 24H2, declared here so older SDKs still compile. */
typedef struct {
  int mode;
  BOOL use_show_window;
  WORD show_window;
} vein_console_options;
typedef HRESULT(WINAPI *vein_alloc_console)(vein_console_options *, int *);

#define VEIN_CONSOLE_NO_WINDOW 2

/* Without a console, every `git`, `blood` or language server this process starts would open a
 * visible one of its own. Takes a console that has no window, for them to inherit. Returns 0 when
 * there is a console afterwards, else -1. */
int vein_hidden_console(void) {
  if (GetConsoleCP() != 0) return 0;
  vein_alloc_console alloc = (vein_alloc_console)(void *)GetProcAddress(
      GetModuleHandleW(L"kernel32.dll"), "AllocConsoleWithOptions");
  if (!alloc) return -1;
  /* Allocating replaces the standard handles, and the log is behind stderr. */
  HANDLE in = GetStdHandle(STD_INPUT_HANDLE);
  HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
  HANDLE err = GetStdHandle(STD_ERROR_HANDLE);
  vein_console_options options = {VEIN_CONSOLE_NO_WINDOW, FALSE, 0};
  int result = 0;
  HRESULT made = alloc(&options, &result);
  SetStdHandle(STD_INPUT_HANDLE, in);
  SetStdHandle(STD_OUTPUT_HANDLE, out);
  SetStdHandle(STD_ERROR_HANDLE, err);
  return SUCCEEDED(made) ? 0 : -1;
}

/* Puts this process in a job that kills its members when the last handle to it closes. Children join
 * the job, and only this process holds the handle, so however it ends, the worker and everything the
 * worker started end with it. Returns 0 on success. */
int vein_die_together(void) {
  HANDLE job = CreateJobObjectW(NULL, NULL);
  if (!job) return -1;
  JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits = {0};
  limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
  if (!SetInformationJobObject(job, JobObjectExtendedLimitInformation, &limits, sizeof limits) ||
      !AssignProcessToJobObject(job, GetCurrentProcess())) {
    CloseHandle(job);
    return -1;
  }
  return 0; /* The handle stays open for as long as this process runs. */
}

/* The job above already does this. */
int vein_follow_parent(void) { return 0; }
