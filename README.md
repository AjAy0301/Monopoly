# Monopoly

## Contributing

After accepting your GitHub invitation, clone this repository using the URL under **Code**. From the project folder, start each change on a new branch.

```sh
git switch main
git pull --ff-only
git switch -c feature/short-description
```

Replace `short-description` with a name for your change. Review your files with `git status`, stage the relevant files with `git add`, then commit and push.

```sh
git commit -m "Describe the change"
git push -u origin HEAD
```

Open a pull request into `main` and describe how you tested the change.
